/* Step 10, variant C: the page, the lines, the label card, the dialogs and the keyboard. */
function byId(id) { return document.getElementById(id); }
var win = $('#win');
function tell(t) { clearTimeout(S.ft); var l = $('#live'); l.textContent = ''; setTimeout(function () { l.textContent = t; }, 30); S.msg = t; $('#sb-msg').textContent = t; }
function on(id, fn, ui) { fn.ui = !!ui; H[id] = fn; return id; }

/* ---------- updating in place (focus and what is being typed stay) ---------- */
function nodeKey(n) { return n.nodeType === 1 ? (n.id || '') : ''; }
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.parentNode.replaceChild(b, a); return; }
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  var i, n; for (i = a.attributes.length - 1; i >= 0; i--) { n = a.attributes[i].name; if (!b.hasAttribute(n)) a.removeAttribute(n); }
  for (i = 0; i < b.attributes.length; i++) if (a.getAttribute(b.attributes[i].name) !== b.attributes[i].value) a.setAttribute(b.attributes[i].name, b.attributes[i].value);
  if (a.tagName === 'INPUT') { if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.hasAttribute('checked'); else if (!(a === document.activeElement && S.typing) && a.value !== (b.getAttribute('value') || '')) a.value = b.getAttribute('value') || ''; return; }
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

/* ---------- fields ---------- */
function qn(s, blk) { return s ? '<span class="qn' + (blk ? ' blk' : '') + '">' + esc(s) + '</span>' : ''; }
function frow(id, label, control, o) { o = o || {}; var e = S.err && S.err.id === id ? S.err.text : ''; return '<div class="frow"><label for="' + id + '">' + esc(label) + '</label>' + control + (e ? '<span class="err" id="' + id + '-e">' + esc(e) + '</span>' : '') + (o.help ? '<span class="help" id="' + id + '-h">' + o.help + '</span>' : '') + qn(o.qn, 1) + '</div>'; }
function inp(id, v, o) { o = o || {}; var e = S.err && S.err.id === id; return '<input class="inp" id="' + id + '" value="' + esc(v == null ? '' : v) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.type ? ' type="' + o.type + '"' : '') + (e ? ' aria-invalid="true" aria-describedby="' + id + '-e"' : o.help ? ' aria-describedby="' + id + '-h"' : '') + ' autocomplete="off"' + (o.attrs || '') + '>'; }
function sel(id, v, opts, o) { return '<select class="sel" id="' + id + '"' + (o && o.label ? ' aria-label="' + esc(o.label) + '"' : '') + '>' + opts.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(v) === String(p[0]) ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('') + '</select>'; }
function fT(id, label, v, fn, o) { on(id, fn); return frow(id, label, inp(id, v, o), o); }
function fS(id, label, v, opts, fn, o) { on(id, fn); return frow(id, label, sel(id, v, opts), o); }
function btn(a, p, label, cls, id) { return '<button class="' + (cls || 'kbtn') + '" type="button" data-a="' + a + '"' + (p == null ? '' : ' data-p="' + esc(p) + '"') + (id ? ' id="' + id + '"' : '') + '>' + label + '</button>'; }
function dataUrl(p) { var b = files().get(p); if (!b) return ''; var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return 'data:' + (MIME[ext(p)] || 'application/octet-stream') + ';base64,' + btoa(s); }
function kindWord(p) { var k = idx().kind[p]; return { item: 'question', test: 'test', stim: 'shared text', media: /^image/.test(MEDIA[ext(p)] || '') ? 'picture' : 'media file', style: 'style sheet', labelfile: 'label file', results: 'results file' }[k] || 'file'; }
function userWord(paths) { var I = idx(); return paths.every(function (u) { return I.kind[u] === 'item'; }) ? plural(paths.length, 'question') : paths.every(function (u) { return I.kind[u] === 'test'; }) ? plural(paths.length, 'test') : plural(paths.length, 'document'); }

/* ---------- the label card ---------- */
function lineValue(L, d, lg, fk) { var l = Label.line(L, d.k, lg); return l ? (l.v[fk || ''] == null ? '' : l.v[fk || '']) : ''; }
function setLine(L, d, lg, fk, v) { var l = Label.line(L, d.k, lg) || Label.add(L, d.k, lg); l.v[fk || ''] = v; if (!Object.keys(l.v).some(function (k) { return String(l.v[k]).trim() && !(d.fixed && d.fixed[k] != null); })) L.lines.splice(L.lines.indexOf(l), 1); }
function control(id, f, v, ph) { return f.kind === 'vocab' ? sel(id, v, [['', 'not stated']].concat(f.opts.map(function (o) { return [o, o]; }))) : inp(id, v, { ph: ph || (f.kind === 'date' ? 'yyyy-mm-dd' : f.kind === 'dur' ? 'minutes' : ''), help: f.hint }); }
function commonLine(L, d, lg, prim, f) {
  var fld = d.fields ? d.fields.filter(function (x) { return !x.hidden; })[0] : d, fk = d.fields ? fld.k : '', id = f + d.k, perLang = d.kind === 'lang' || d.kind === 'langlist';
  on(id, function (v) { setLine(L, d, perLang ? lg : prim, fk, v); });
  return frow(id, d.label, control(id, fld, lineValue(L, d, perLang ? lg : prim, fk), perLang && lg !== prim ? lineValue(L, d, prim, fk) : ''), { help: d.hint, qn: 'lom:' + d.cat + '/' + d.el + (d.fixed ? ' (role ' + d.fixed.role + ')' : '') });
}
function extraLine(L, l, f, key) {
  var d = LINE[l.d], fields = d.fields ? d.fields.filter(function (x) { return !x.hidden; }) : [{ k: '', label: d.label, kind: d.kind === 'langlist' ? 'lang' : d.kind, opts: d.opts, hint: d.hint }];
  return '<div class="xline" id="' + f + l.id + '"><div class="xh"><b>' + esc(d.label) + '</b>' + (d.na ? '<span class="tagna">not advised for QTI; kept as it is</span>' : '') + qn('lom:' + (d.cat ? d.cat + '/' : '') + d.el) + btn('line-remove', key + '|' + l.id, 'Remove', 'kbtn quiet', f + l.id + '-rm') + '</div>' +
    fields.map(function (fl) { var id = f + l.id + '-' + (fl.k || 'v'); on(id, function (v) { l.v[fl.k] = v; }); return frow(id, fields.length > 1 ? fl.label : 'Value', control(id, fl, l.v[fl.k] == null ? '' : l.v[fl.k]), { help: fl.hint }); }).join('') + '</div>';
}
function goalHtml(L, g, f, key) {
  var id = f + g.id + '-', more = S.glm[g.id] || g.provider || g.region || g.version;
  on(id + 'label', function (v) { g.label = v.trim(); });
  on(id + 'uri', function (v) { v = v.trim(); if (v && !/^https?:\/\/\S+$/.test(v)) return { err: 'The address of a learning goal starts with https:// and has no spaces.' }; g.uri = v; if (v) S.goalUri = 1; return v ? 'The goal points to ' + v + '. Its code is ' + Label.guidOf(g) + '.' : ''; });
  on(id + 'guid', function (v) { g.guid = v.trim(); });
  var h = '<div class="goal" id="' + f + g.id + '">' + frow(id + 'label', 'Goal', inp(id + 'label', g.label, { ph: 'what the student can do' }), { qn: 'csm:label' }) +
    frow(id + 'uri', 'Web address', inp(id + 'uri', g.uri, { ph: 'https://', help: 1 }), { help: 'The address of this goal in a curriculum list (CASE). Paste it from the list.', qn: 'csm:caseItemURI' }) +
    frow(id + 'guid', 'Code', inp(id + 'guid', g.guid, { ph: g.uri ? Label.guidOf(g) + ' (from the address)' : '' }), { help: g.guid ? '' : 'Leave it empty and the editor takes the code from the address.', qn: 'csm:GUID (required)' });
  if (more) ['provider', 'region', 'version'].forEach(function (k) { on(id + k, function (v) { g[k] = v.trim(); }); h += frow(id + k, { provider: 'Whose list', region: 'Country or region', version: 'Version of the list' }[k], inp(id + k, g[k]), { qn: { provider: 'csm:curriculumStandardsMetadata/@providerId', region: 'csm:setOfGUIDs/@region', version: 'csm:setOfGUIDs/@version' }[k] }); });
  return h + '<div class="gbar">' + (more ? '' : btn('goal-more', g.id, 'Whose list, region, version…', 'kbtn quiet', id + 'more')) + btn('goal-remove', key + '|' + g.id, 'Remove this goal', 'kbtn quiet', id + 'rm') + '</div></div>';
}
function autoRows(key) {
  var I = idx(), yn = function (b) { return b ? 'yes' : 'no'; };
  if (key === '') { var root = S.pkg.manifest.root, c = GROUPS.map(function (g) { var n = I.paths.filter(function (p) { return group(p) === g[0]; }).length; return n ? plural(n, g[2]) : ''; }).filter(Boolean).join(', ');
    return [['Version of QTI', '3.0.1', 'imscp:schemaversion'], ['Contains', c, 'imscp:resources'], ['List of the package', 'imsmanifest.xml, written by the editor', 'imscp:manifest · imscp:organizations (empty)']]; }
  var a = autoOf(key), k = I.kind[key], rows = [['Identifier', a.identifier, 'lom:general/identifier/entry'], ['Kind of file', { item: 'QTI question', test: 'QTI test', stim: 'QTI shared text' }[k] || a.format, 'lom:technical/format ' + a.format]];
  if (k === 'item') { var md = QtiRp.deriveQtiMetadata(I.docs.get(key).root, manualOf(labelOf(key)));
    rows.push(['Kind of question', md.interactionType.map(function (t) { return INTERACTION[t] || t; }).join(', ') || 'no question in it', 'qtim:interactionType ' + md.interactionType.join(' ')], ['Right answer known', yn(md.solutionAvailable), 'qtim:solutionAvailable'], ['Feedback', { none: 'none', nonadaptive: 'yes', adaptive: 'yes, step by step' }[md.feedbackType], 'qtim:feedbackType ' + md.feedbackType], ['Time counts', yn(md.timeDependent), 'qtim:timeDependent'], ['Varying values', yn(md.itemTemplate), 'qtim:itemTemplate'], ['Several questions in one', yn(md.composite), 'qtim:composite'],
      ['Scored by', md.scoringMode.map(function (m) { return { responseprocessing: 'the question itself', human: 'a person', externalmachine: 'another system' }[m]; }).join(', ') || 'nothing yet', 'qtim:scoringMode ' + md.scoringMode.join(' ')], ['Made with', md.toolName ? md.toolName + ' ' + (md.toolVersion || '') : 'not stated in the question', 'qtim:toolName · qtim:toolVersion' + (md.portableCustomInteractionContext ? ' · qtim:portableCustomInteractionContext' : '')]); }
  if (k !== 'item' && k !== 'test' && k !== 'stim') rows.push(['Size', plural(files().get(key).length, 'byte'), '']);
  return rows;
}
function labelHtml(key) {
  var hl = key === '' ? 'h4' : 'h5', isPkg = key === '', I = idx(), k = isPkg ? 'pkg' : I.kind[key], L = labelOf(key), auto = isPkg ? pkgAuto() : autoOf(key), id = isPkg ? 'pkg' : rid(key), f = 'f-' + id + '-', isDoc = k === 'item' || k === 'test' || k === 'stim';
  var prim = auto.language || '', lg = S.lang[key] || prim, other = lg !== prim, langs = [prim]; L.langs.concat(L.lines.map(function (l) { return l.lang; })).forEach(function (c) { if (c && langs.indexOf(c) < 0) langs.push(c); });
  on(f + 'lg', function (v) { if (v.charAt(0) === '+') { v = v.slice(1); snap(); L.langs.push(v); commit(); S.lang[key] = v; return 'The label now has texts in ' + langName(v) + ' too. Lines you leave empty fall back on ' + langName(prim) + '.'; } S.lang[key] = v; return 'Texts of the label in ' + langName(v) + '.'; }, true);
  var left = '<div class="langbar"><label for="' + f + 'lg">Texts of this label in</label>' + sel(f + 'lg', lg, langs.map(function (c) { return [c, langName(c)]; }).concat(LANGS.filter(function (l) { return langs.indexOf(l[0]) < 0; }).map(function (l) { return ['+' + l[0], 'Add ' + l[1] + '…']; }))) + (other ? '<span class="muted">Empty lines fall back on ' + langName(prim) + '.</span>' : '') + qn('lom:string/@language') + '</div>';
  /* title and language are the document's own: one place to change them, the label follows */
  if (isDoc || isPkg) {
    if (!other) left += fT(f + 'title', 'Title', auto.title, function (v) { v = v.trim(); if (!v) return { err: 'A title cannot be empty.' }; if (isPkg) S.pkgMeta.title = v; else setDoc(key, function (root) { root.attributes.title = v; }); S.titled = 1; return isPkg ? '' : 'The title is changed in the ' + kindWord(key) + ' itself; the label follows it.'; }, { help: isPkg ? '' : 'This is the title of the ' + kindWord(key) + ' itself. The label always says the same.', qn: isPkg ? 'lom:general/title' : (I.docs.get(key).root.name + '/@title = lom:general/title (PKG-04)') });
    else { var td = { k: 'title', kind: 'lang' }; left += fT(f + 'title', 'Title', lineValue(L, td, lg), function (v) { setLine(L, td, lg, '', v); }, { ph: auto.title, qn: 'lom:general/title/string language="' + lg + '"' }); }
    if (!other) left += fS(f + 'lang', 'Language', prim, prim ? LANGS : [['', 'Not stated']].concat(LANGS), function (v) { S.langAuto[key] = 1; if (isPkg) S.pkgMeta.lang = v; else setDoc(key, function (root) { root.attributes['xml:lang'] = v; }); if (S.lang[key]) delete S.lang[key]; S.langed = 1; return (isPkg ? 'The package' : 'The ' + kindWord(key)) + ' is in ' + langName(v) + '.'; }, { qn: isPkg ? 'lom:general/language' : '@xml:lang = lom:general/language' });
  }
  LINES.filter(function (d) { return d.common && (isDoc || isPkg || d.k !== 'kind') && !(d.k === 'kind' && k === 'stim'); }).forEach(function (d) { if (other && !(d.kind === 'lang' || d.kind === 'langlist')) return; left += commonLine(L, d, lg, prim, f); });
  if (k === 'item' && !other) {
    on(f + 'human', function (v) { L.manual.human = v; return v ? 'A person scores this question, or part of it.' : ''; }); on(f + 'machine', function (v) { L.manual.machine = v; });
    left += '<div class="frow"><span class="lab" id="' + f + 'sc">Scored by</span><span class="checks" role="group" aria-labelledby="' + f + 'sc"><label><input type="checkbox" id="' + f + 'human"' + (L.manual.human ? ' checked' : '') + '> a person</label><label><input type="checkbox" id="' + f + 'machine"' + (L.manual.machine ? ' checked' : '') + '> another system</label></span><span class="help">That the question scores itself is filled in automatically.</span>' + qn('qtim:scoringMode human · externalmachine', 1) + '</div>';
    left += fT(f + 'vendor', 'Maker of the tool', L.manual.vendor, function (v) { if (v.length > 256) return { err: 'At most 256 characters.' }; L.manual.vendor = v; }, { qn: 'qtim:toolVendor' });
  }
  if (isPkg) {
    var schema = kidsOf(metaEl(S.pkg.manifest.root), 'schema')[0], root = S.pkg.manifest.root;
    left += fS(f + 'schema', 'Kind of package', textOf(schema), SCHEMAS.map(function (s) { return [s, s === 'QTI Package' ? 'Package (usual)' : s.replace('QTI ', '')]; }), function (v) { schema.children = [{ kind: 'text', value: v }]; }, { qn: 'imscp:schema' });
    left += fT(f + 'ident', 'Identifier', root.attributes.identifier, function (v) { v = v.trim(); if (!/^[A-Za-z_][\w.-]*$/.test(v)) return { err: 'Start with a letter; then letters, digits, - _ and . only.' }; if (idx().byId[v]) return { err: 'A line of the package already has this identifier.' }; root.attributes.identifier = v; }, { help: 'Made from the title. Other systems use it to recognise the package.', qn: 'imscp:manifest/@identifier (xs:ID)' });
  }
  var rows = autoRows(key), right = '<div class="auto" id="' + f + 'auto"><' + hl + '>' + svg('i-lock') + 'Filled in automatically</' + hl + '><dl>' + rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + qn(r[2], 1) + '</dd>'; }).join('') + '</dl><p>' + (isPkg ? 'The editor writes these when it saves.' : isDoc ? 'These come from the ' + kindWord(key) + ' itself and are written again at every save. To change one, change the ' + kindWord(key) + '.' : 'These come from the file.') + '</p></div>';
  var h = '<div class="two"><div><' + hl + '>You fill in</' + hl + '>' + left + '</div>' + right + '</div>';
  /* learning goals */
  h += '<div class="sect"><' + hl + '>Learning goals ' + qn('csm:curriculumStandardsMetadataSet') + '</' + hl + '>' + (L.goals.length ? '' : '<p class="muted">None yet. A learning goal ties this ' + (isPkg ? 'package' : kindWord(key)) + ' to a goal in a curriculum list.</p>') + L.goals.map(function (g) { return goalHtml(L, g, f, key); }).join('');
  if (L.goals.length && (S.glm[key + '#for'] || L.goalsFor.label || L.goalsFor.part)) { on(f + 'gfl', function (v) { L.goalsFor.label = v.trim(); }); on(f + 'gfp', function (v) { L.goalsFor.part = v.trim(); }); h += frow(f + 'gfl', 'Goals are about', inp(f + 'gfl', L.goalsFor.label, { ph: 'the whole ' + (isPkg ? 'package' : kindWord(key)) }), { qn: '@resourceLabel' }) + frow(f + 'gfp', 'Part', inp(f + 'gfp', L.goalsFor.part), { help: 'Only when the goals are about one part, for instance one of two questions in it.', qn: '@resourcePartId' }); }
  h += '<div class="cardbar">' + btn('goal-add', key, svg('i-plus') + 'Add a learning goal', 'kbtn', f + 'goal-add') + (L.goals.length && !S.glm[key + '#for'] && !L.goalsFor.label && !L.goalsFor.part ? btn('goal-for', key, 'Goals for a part only…', 'kbtn quiet', f + 'goal-for') : '') + '</div></div>';
  /* every other line of the label */
  var extra = L.lines.filter(function (l) { var d = LINE[l.d]; return d && !d.common && (!(l.lang) || l.lang === lg || !(d.kind === 'lang' || d.kind === 'langlist' || d.fields)); });
  h += '<div class="sect"><' + hl + '>More lines <span class="muted">(' + extra.length + ')</span></' + hl + '>' + extra.map(function (l) { return extraLine(L, l, f, key); }).join('') + '<div class="cardbar"><button class="kbtn" type="button" id="' + f + 'add" data-a="line-menu" data-p="' + esc(key) + '" aria-haspopup="menu">' + svg('i-plus') + 'Add a line…</button><span class="muted">Version, other makers, where it is used, subject and level, remarks, and every other line a label can have.</span></div></div>';
  if (L.external) h += '<div class="sect"><' + hl + '>In a file of its own</' + hl + '><p>' + esc(base(L.external.path)) + ' holds: ' + esc(L.external.label.lines.map(function (l) { return (LINE[l.d] ? LINE[l.d].label : l.d) + ' “' + (l.v[''] || '') + '”'; }).join('; ')) + '. ' + qn('resource type="resourcemetadata/xml" + imscp:dependency') + '</p><div class="cardbar">' + btn('bring-in', key, 'Bring it into this label', 'kbtn', f + 'bring') + '<span class="muted">The lines move into the package list and the file goes.</span></div></div>';
  if (L.kept.length) h += '<div class="sect"><' + hl + '>Kept as it arrived</' + hl + '><ul class="kept">' + L.kept.map(function (kp, i) { return '<li>' + esc((kp.el.prefix ? kp.el.prefix + ':' : '') + kp.el.name + (Label.textOf(kp.el) ? ' = ' + Label.textOf(kp.el) : '')) + ' — from another program; not shown as a field, written back unchanged. ' + btn('kept-remove', key + '|' + i, 'Remove', 'kbtn quiet', f + 'kept-' + i) + '</li>'; }).join('') + '</ul></div>';
  return h;
}

/* ---------- a line of the packing list and its card ---------- */
function useText(p) {
  var I = idx(), k = I.kind[p], us = users(p), uses = I.uses[p] || [], v = I.variantOf[p];
  if (k === 'item') { var tests = us.filter(function (u) { return I.kind[u] === 'test'; }); return (tests.length ? 'in ' + nameList(tests, 1) : 'in no test') + (uses.length ? ' · uses ' + nameList(uses, 3) : ''); }
  if (k === 'test') return plural(uses.length, 'question');
  if (us.length) return 'used by ' + userWord(us) + ': ' + nameList(us, 3);
  if (v) return 'another version of ' + q(base(v));
  return k === 'results' ? 'results of earlier use' : k === 'labelfile' ? 'a label in a file of its own' : dir(p) ? 'in ' + dir(p) + '/' : '';
}
function stateHtml(p, id) {
  var I = idx(), k = I.kind[p], pr = probsAt(p), st = Label.line(labelOf(p), 'status'), s;
  if (pr.length) s = '<span class="lstate ' + pr[0].sev + '" id="ls-' + id + '">' + svg(pr[0].sev === 'e' ? 'i-error' : 'i-warn') + 'Not right yet</span>';
  else if (k === 'item' || k === 'test' || k === 'stim') s = '<span class="lstate idle" id="ls-' + id + '">' + (st && st.v[''] === 'draft' ? 'Draft' : k === 'stim' && !users(p).length ? 'Not used' : '') + '</span>';
  else s = '<span class="lstate idle" id="ls-' + id + '">' + (users(p).length ? '' : k === 'results' ? 'Kept as it is' : S.added[p] ? 'Not used yet · added just now' : 'Not used yet') + '</span>';
  return s;
}
function lineHtml(p) {
  var I = idx(), k = I.kind[p], id = rid(p), open = !!S.open[p], cur = S.row === p, name;
  if (S.rename === p) name = '<span class="rn"><label class="sr" for="rn">New name for ' + esc(base(p)) + '</label><input class="inp" id="rn" value="' + esc(base(p).replace(/\.[^.]*$/, '')) + '" autocomplete="off" spellcheck="false" aria-describedby="rn-ext' + (S.renameErr ? ' rn-err' : '') + '"' + (S.renameErr ? ' aria-invalid="true"' : '') + '><span id="rn-ext">.' + esc(ext(p)) + '</span>' + btn('rename-ok', p, 'Rename', 'kbtn', 'rn-ok') + btn('rename-cancel', p, 'Cancel', 'kbtn quiet', 'rn-no') + '</span>';
  else name = '<button class="lname" type="button" id="ln-' + id + '" data-line="' + esc(p) + '" aria-expanded="' + open + '" tabindex="' + (cur && S.col !== 'tick' ? 0 : -1) + '" aria-describedby="lu-' + id + ' ls-' + id + '">' + svg('i-chev-r') + '<span>' + esc(k === 'item' || k === 'test' || k === 'stim' ? I.title[p] : base(p)) + '</span></button>';
  return '<li class="line' + (cur ? ' cur' : '') + '" id="li-' + id + '"><div class="lrow">' + (k === 'item' ? '<input type="checkbox" id="tk-' + id + '" data-tick="' + esc(p) + '" tabindex="' + (cur && S.col === 'tick' ? 0 : -1) + '" aria-label="Tick ' + esc(I.title[p]) + ' for one label action"' + (S.tick[p] ? ' checked' : '') + '>' : '<span></span>') + name +
    '<span class="luse" id="lu-' + id + '">' + esc(useText(p)) + (k === 'item' || k === 'test' || k === 'stim' ? qn(' ' + p) : '') + '</span>' + stateHtml(p, id) + '</div>' +
    (S.rename === p && S.renameErr ? '<p class="err" id="rn-err" style="margin:0 0 6px 28px">' + esc(S.renameErr) + '</p>' : '') + (open ? cardHtml(p) : '') + '</li>';
}
function cardHtml(p) {
  var I = idx(), k = I.kind[p], id = rid(p), us = users(p), isDoc = k === 'item' || k === 'test' || k === 'stim', c = S.confirm === p, h = '<div class="card" id="cd-' + id + '" role="group" aria-label="' + esc('Label and file of ' + titleOf(p)) + '"><div class="cardbar">';
  if (isDoc) h += btn('open-doc', p, 'Open the ' + kindWord(p), 'kbtn', 'cb-open-' + id);
  h += btn('rename', p, 'Rename the file <kbd>F2</kbd>', 'kbtn', 'cb-rn-' + id) + btn('move', p, 'Move to a folder…', 'kbtn', 'cb-mv-' + id) + (isDoc ? '' : btn('replace', p, 'Replace with another file…', 'kbtn', 'cb-rp-' + id)) + '<span class="sp"></span>' + btn('remove', p, 'Remove…', 'kbtn danger', 'cb-rm-' + id) + '</div>';
  if (c) { var docs = us.filter(function (u) { return I.docs.has(u); }); h += '<div class="confirm" id="cf-' + id + '" role="group" aria-label="Remove"><p>' + esc(userWord(docs) + (docs.length === 1 ? ' uses' : ' use') + ' this ' + kindWord(p) + ': ' + nameList(docs, 6) + '. Removing it takes it out of ' + (docs.length === 1 ? 'that ' + kindWord(docs[0]) : 'all of them') + ' as well.') + '</p>' + btn('remove-cancel', p, 'Keep it', 'kbtn', 'cf-no') + ' ' + btn('remove-go', p, 'Remove it and take it out of ' + userWord(docs), 'kbtn danger', 'cf-go') + '</div>'; }
  if (S.moving === p) { on('mv', function () {}, true); h += '<div class="frow" id="mvrow"><label for="mv">Folder</label><span class="pair">' + inp('mv', dir(p), { attrs: ' list="mv-list" spellcheck="false"' }) + btn('move-go', p, 'Move', 'kbtn', 'mv-go') + btn('move-cancel', p, 'Cancel', 'kbtn quiet', 'mv-no') + '</span><datalist id="mv-list">' + folders().map(function (d) { return '<option value="' + esc(d) + '">'; }).join('') + '</datalist>' + (S.moveErr ? '<span class="err">' + esc(S.moveErr) + '</span>' : '<span class="help">A folder of the package, or a new one. Leave it empty for the top of the package. Every document that uses the file follows.</span>') + '</div>'; }
  if (/^image/.test(MEDIA[ext(p)] || '')) h += '<img class="preview" src="' + dataUrl(p) + '" alt="' + esc('Preview of ' + base(p)) + '">';
  h += '<p class="usedby">' + (isDoc ? '<code>' + esc(p) + '</code>' + (us.length ? ' · in ' : '') : '<code>' + esc(p) + '</code> · ' + (us.length ? 'used by ' : I.variantOf[p] ? 'another version of ' + esc(base(I.variantOf[p])) + '; no question shows it' : 'nothing uses it yet. It stays in the package and is saved with it; put it in a question with Insert › Picture, or in the question itself under “File”.')) +
    us.map(function (u, i) { return ' <button class="lnk" type="button" id="ub-' + id + '-' + i + '" data-a="open-doc" data-p="' + esc(u) + '">' + esc(titleOf(u)) + '</button>'; }).join(',') + '</p>';
  return h + labelHtml(p) + '</div>';
}
function folders() { var s = {}; idx().paths.forEach(function (p) { var d = dir(p); while (d) { s[d] = 1; d = dir(d); } }); return Object.keys(s).sort(); }
function matches(p) {
  var I = idx(), t = S.filter.trim().toLowerCase(), k = I.kind[p]; if (t && (I.title[p] + ' ' + p).toLowerCase().indexOf(t) < 0) return false;
  if (S.show === 'attn') return probsAt(p).length > 0;
  if (S.show === 'unused') return k !== 'item' && k !== 'test' && !users(p).length;
  if (S.show === 'shared') return users(p).length > 1;
  if (S.show === 'nogoal') return k === 'item' && !labelOf(p).goals.length;
  if (S.show === 'draft') { var st = Label.line(labelOf(p), 'status'); return !!st && st.v[''] === 'draft'; }
  return true;
}
function visibleLines() { var out = []; GROUPS.forEach(function (g) { if (isFolded(g[0])) return; var ps = idx().paths.filter(function (p) { return group(p) === g[0] && matches(p); }); out = out.concat(S.limit[g[0]] || filtering() ? ps : ps.slice(0, 60)); }); return out; }
function filtering() { return !!S.filter.trim() || S.show !== 'all'; }
function isFolded(g) { if (S.fold[g] !== undefined) return S.fold[g]; return !filtering() && idx().paths.filter(function (p) { return group(p) === g; }).length > 40; }

/* ---------- the packing list ---------- */
function arrivalHtml() {
  var r = S.report, n = attention().length, part = function (k, title, list, empty) { var o = !!S.arr[k]; return '<h3><button class="fold" type="button" id="ar-' + k + '" data-a="arr" data-p="' + k + '" aria-expanded="' + o + '">' + svg('i-chev-r') + title + ' <span class="n">(' + list.length + ')</span></button></h3>' + (o ? (list.length ? '<ul id="arl-' + k + '">' + list.map(function (x) { return '<li>' + esc(x.text) + ' ' + qn(x.qn) + '</li>'; }).join('') + '</ul>' : '<p class="muted">' + empty + '</p>') : ''); };
  if (!S.arr.open) return '<section class="slip" id="arrival" aria-label="Arrival report"><p><b>Arrival report</b> of ' + esc(r.name) + ' · ' + btn('arr-show', null, 'Show it', 'kbtn quiet', 'ar-show') + '</p></section>';
  return '<section class="slip" id="arrival" aria-labelledby="ar-h"><p><b id="ar-h">Arrival report</b> · ' + esc(r.name) + ' was made for QTI ' + esc(r.version) + '. It could be read completely; nothing was refused. This editor writes QTI 3.0.1.</p>' +
    part('adapted', 'Adapted', r.adapted, 'Nothing had to be adapted.') + part('kept', 'Kept as it arrived, without a place of its own in this editor', r.kept, 'Nothing.') + (r.skipped.length ? part('skipped', 'Could not be taken in', r.skipped, '') : '') +
    '<h3>' + (n ? '<button class="fold" type="button" id="ar-probs" data-a="goto-attn">' + svg('i-chev-r') + 'Not right yet <span class="n">(' + n + ') · each with its solution, below</span></button>' : '<span class="allgood">' + svg('i-ok') + 'Nothing is wrong with it.</span>') + '</h3>' +
    '<p style="margin-top:8px">' + btn('arr-hide', null, 'Put the report away', 'kbtn quiet', 'ar-hide') + '</p></section>';
}
function attnHtml(at) {
  var I = idx(), h = '<h3 id="attn-h" tabindex="-1">Not right yet <span class="n">(' + at.length + ')</span></h3>';
  if (!at.length) return h + '<p class="allgood" id="attn-ok">' + svg('i-ok') + 'Nothing. Every file is used or kept on purpose, and everything a question shows is in the package.</p>';
  return h + '<ul class="attn" id="attn">' + at.map(function (p, i) {
    var fx = '', f = 'fx-' + i + '-';
    if (p.type === 'stray') fx = btn('fix-remove', p.path, 'Remove it', 'kbtn', f + 'a') + btn('fix-keep', p.path, 'Keep it in the package', 'kbtn', f + 'b') + '<span class="muted">Keep it if you still want to put it in a question.</span>';
    else if (p.type === 'missing') { var pics = I.paths.filter(function (x) { return I.kind[x] === I.kind[p.path] || (I.kind[x] === 'media' && MEDIA[ext(p.path)]); });
      on(f + 's', function (v) { if (!v) return; repoint(p.path, v); S.solved.missing = 1; S.focus = 'attn-h'; return q(titleOf(p.at)) + ' now shows ' + q(base(v)) + '.'; });
      fx = btn('fix-add', p.path, 'Add the file…', 'kbtn', f + 'a') + sel(f + 's', '', [['', 'Use a file from the package…']].concat(pics.map(function (x) { return [x, base(x)]; })), { label: 'Use a file from the package instead of ' + base(p.path) }) + btn('fix-unlink', p.path, 'Take it out of the ' + kindWord(p.at), 'kbtn', f + 'c'); }
    else if (p.type === 'listed') fx = btn('fix-add', p.path, 'Add the file…', 'kbtn', f + 'a') + btn('fix-unlist', p.path, 'Take it off the list', 'kbtn', f + 'b');
    else if (p.type === 'langs') fx = btn('fix-langs', '', 'Add the languages the package uses', 'kbtn', f + 'a') + '<span class="muted">Missing: ' + esc(p.langs.map(langName).join(', ')) + '. After this the editor keeps the list right.</span>';
    else if (p.at) fx = btn('open-doc', p.at, 'Open the ' + kindWord(p.at), 'kbtn', f + 'a');
    return '<li id="at-' + i + '">' + '<span class="' + p.sev + '">' + svg(p.sev === 'e' ? 'i-error' : 'i-warn') + '</span><span><span class="sr">' + (p.sev === 'e' ? 'Error: ' : 'Warning: ') + '</span>' + esc(p.text) + ' ' + qn(p.rule + (p.path ? ' · ' + p.path : '')) + '</span><span class="fixes">' + fx + '</span></li>'; }).join('') + '</ul>';
}
function listHtml() {
  var I = idx(), at = attention(), L = labelOf(''), all = I.paths, vis = 0, vl = visibleLines();
  if (!S.row || vl.indexOf(S.row) < 0) { S.row = vl[0] || null; S.col = 'name'; }
  var counts = GROUPS.map(function (g) { return [g, all.filter(function (p) { return group(p) === g[0]; })]; });
  var h = '<h2 id="pl-h"><small>Packing list</small>' + esc(S.pkgMeta.title) + '</h2><p class="sum">' + counts.filter(function (c) { return c[1].length; }).map(function (c) { return plural(c[1].length, c[0][2]); }).join(' · ') + '. Everything that goes into the zip is on this page; the editor writes the list of the package from it.</p>';
  if (S.report) h += arrivalHtml();
  var au = Label.line(L, 'author');
  h += '<h3 id="lb-h">Label of the package</h3><p>' + esc(S.pkgMeta.title) + ' · ' + langName(S.pkgMeta.lang) + ' · ' + (au && au.v.name ? 'by ' + esc(au.v.name) : 'no author yet') + ' · ' + plural(L.goals.length, 'learning goal') + ' <button class="kbtn" type="button" id="lb-pkg" data-a="pkg-label" aria-expanded="' + !!S.open[''] + '">' + (S.open[''] ? 'Close the label' : 'Edit the label') + '</button></p>' + (S.open[''] ? '<div class="card" id="cd-pkg" role="group" aria-label="Label of the package" style="margin-left:0">' + labelHtml('') + '</div>' : '');
  h += attnHtml(at);
  var ticks = Object.keys(S.tick).filter(function (p) { return S.tick[p]; });
  var body = counts.filter(function (c) { return c[1].length; }).map(function (c) {
    var g = c[0], ps = c[1].filter(matches), folded = isFolded(g[0]), bad = (filtering() ? ps : c[1]).filter(function (p) { return probsAt(p).length; }).length, lim = S.limit[g[0]] || filtering() ? ps : ps.slice(0, 60); if (!folded) vis += ps.length;
    if (filtering() && !ps.length) return '';
    return '<h4 class="grp"><button class="fold" type="button" id="g-' + g[0] + '" data-a="fold" data-p="' + g[0] + '" aria-expanded="' + !folded + '">' + svg('i-chev-r') + g[1] + ' <span class="n">(' + (filtering() ? ps.length + ' of ' + c[1].length : c[1].length) + (bad ? ' · ' + bad + ' not right yet' : '') + ')</span></button></h4>' +
      (folded ? '' : '<ul class="lines" id="gl-' + g[0] + '">' + lim.map(lineHtml).join('') + '</ul>' + (lim.length < ps.length ? '<p class="more-lines">' + btn('more', g[0], 'Show the other ' + (ps.length - lim.length), 'kbtn', 'gm-' + g[0]) + ' <span class="muted">or type in “Find” to narrow the list.</span></p>' : ''));
  }).join('');
  on('pl-filter', function (v) { S.filter = v; }, true); on('pl-show', function (v) { S.show = v; return ''; }, true);
  h += '<h3 id="ct-h">Contents <span class="n">(' + plural(all.length, 'line') + ')</span><span class="grow"></span>' + btn('add-files', null, svg('i-plus') + 'Add files…', 'kbtn', 'ct-add') + '</h3>' +
    '<div class="find"><label class="sr" for="pl-filter">Find in the package</label><input class="inp" id="pl-filter" type="search" placeholder="Find a title or a file name" value="' + esc(S.filter) + '" autocomplete="off"><label class="sr" for="pl-show">Show</label>' + sel('pl-show', S.show, [['all', 'Show everything'], ['attn', 'Not right yet'], ['unused', 'Not used by anything'], ['shared', 'Used by more than one'], ['nogoal', 'Questions without a learning goal'], ['draft', 'Drafts']]) + '<span class="cnt" id="pl-cnt">' + (filtering() ? vis + ' of ' + all.length + ' lines' : '') + '</span></div>' +
    (ticks.length ? '<div class="bulk" id="bulk"><b>' + plural(ticks.length, 'question') + ' ticked</b>' + btn('bulk-label', null, 'Label for ' + (ticks.length === 1 ? 'it' : 'these ' + ticks.length) + '…', 'kbtn', 'bulk-go') + btn('bulk-clear', null, 'Untick', 'kbtn quiet', 'bulk-no') + '</div>' : '') + (body || '<p class="muted" id="none">No line matches. ' + btn('find-clear', null, 'Show everything', 'kbtn quiet', 'find-clear') + '</p>');
  return h + '<h3 id="sv-h">Send it</h3><p>' + (S.saved && !S.changed ? 'Saved as ' + esc(S.saved) + '.' : S.saved ? 'Changed since it was saved as ' + esc(S.saved) + '.' : 'Not saved yet.') + ' ' + btn('check', null, svg('i-zip') + 'Check and save as zip…', 'kbtn', 'sv-go') + '</p>';
}

/* ---------- a document on the sheet ---------- */
function docHtml(p) {
  var I = S.pkg ? idx() : null, d = parsed(files().get(p)), k = d ? ROOTKIND[d.root.name] : null, root = d && d.root, n = 0;
  if (!d) return '<p class="docline">' + esc(p) + '</p><p>This file cannot be shown as a page.</p>';
  var h = '<p class="docline"><b>' + { item: 'Question', test: 'Test', stim: 'Shared text' }[k] + '</b> · ' + esc(root.attributes.title || '') + ' <code>' + esc(p) + '</code>' + (S.pkg ? '' : ' · not in a package') + '</p>';
  if (S.pkg) probsAt(p).forEach(function (x, i) { h += '<div class="band" id="pb-' + i + '" role="note">' + svg('i-error') + ' ' + esc(x.type === 'doc' && x.rule === 'AUTH-11' ? 'The right answer of this question is “' + correctOf(root) + '”, and there is no such choice. Mark the right answer below.' : x.text) + ' ' + qn(x.rule) + '</div>'; });
  if (k === 'test') { var refs = []; walk(root, function (e) { if (e.name === 'qti-assessment-item-ref') refs.push(QtiRp.resolvePackagePath(p, e.attributes.href)); }); return h + '<h2>' + esc(root.attributes.title) + '</h2><ol>' + refs.map(function (r, i) { return '<li><button class="lnk" type="button" id="tq-' + i + '" data-a="open-doc" data-p="' + esc(r) + '">' + esc(S.pkg && I.title[r] ? I.title[r] : r) + '</button></li>'; }).join('') + '</ol><p class="muted" style="font:var(--qe-fs-m) var(--qe-font-ui)">The test is put together in step 8; here it shows which questions it holds.</p>'; }
  var body = function (el) { return kidsOf(el).map(function (c) {
    var img = c.name === 'img' ? c : c.name === 'p' ? kidsOf(c, 'img')[0] : null, te = c.name === 'p' ? kidsOf(c, 'qti-text-entry-interaction')[0] : null;
    if (img) { var ip = QtiRp.resolvePackagePath(p, img.attributes.src), has = files().has(ip), id = 'pc-' + (++n), pics = S.pkg ? I.paths.filter(function (x) { return /^image/.test(MEDIA[ext(x)] || ''); }) : [];
      on(id, function (v) { if (!v) return; S.solved.missing = S.solved.missing || !has; setDoc(p, function (r2) { walk(r2, function (e) { if (e.name === 'img' && QtiRp.resolvePackagePath(p, e.attributes.src) === ip) e.attributes.src = relTo(p, v); }); }); if (!has) QtiRp.removeFile(S.pkg, ip); return 'The question now shows ' + q(base(v)) + '.'; });
      return '<div class="obj" id="pic-' + n + '" tabindex="0" role="group" aria-label="' + esc('Picture: ' + (img.attributes.alt || base(ip))) + '"><span class="otab" aria-hidden="true">' + svg('i-pic') + 'Picture</span>' + (has ? '<img src="' + dataUrl(ip) + '" alt="' + esc(img.attributes.alt || '') + '">' : '<div class="nopic">' + svg('i-error') + ' This picture is not in the package: ' + esc(ip) + '</div>') +
        (S.pkg ? '<div class="ctl"><label for="' + id + '">File</label>' + sel(id, has ? ip : '', (has ? [] : [['', base(ip) + ' (not in the package)']]).concat(pics.map(function (x) { return [x, base(x) + (users(x).length ? '' : ' · not used yet')]; }))) + (has ? btn('show-line', ip, 'Its line on the packing list', 'kbtn quiet', id + '-l') : btn('fix-add', ip, 'Add the file…', 'kbtn', id + '-a')) + '</div>' : '<div class="ctl"><code>' + esc(ip) + '</code>' + (has ? ' · found next to the question' : ' · not found next to the question') + '</div>') + '</div>'; }
    if (te) { var parts = c.children.map(function (x) { return x.kind === 'text' ? esc(x.value) : x.name === 'qti-text-entry-interaction' ? '<input class="inp entry" id="te" aria-label="Right answer" value="' + esc(correctOf(root)) + '" autocomplete="off">' : ''; }).join(''); on('te', function (v) { setCorrect(p, v.trim()); }); return '<div class="obj"><span class="otab" aria-hidden="true">Fill in</span><p>' + parts + '</p></div>'; }
    if (c.name === 'p') return '<p>' + esc(textOf(c)) + '</p>';
    if (c.name === 'qti-choice-interaction') { var cor = correctOf(root), pr = kidsOf(c, 'qti-prompt')[0];
      return '<div class="obj" id="q-obj"><span class="otab" aria-hidden="true">Multiple choice</span><p class="prompt" id="q-pr">' + esc(pr ? textOf(pr) : '') + '</p><div class="choices" role="radiogroup" aria-label="Right answer">' + kidsOf(c, 'qti-simple-choice').map(function (ch) { var ci = ch.attributes.identifier, id = 'ch-' + ci; on(id, function () { setCorrect(p, ci); S.solved.key = 1; return q(textOf(ch)) + ' is the right answer now.'; });
        return '<div class="row"><input type="radio" name="correct" id="' + id + '" value="' + esc(ci) + '"' + (cor === ci ? ' checked' : '') + '><label for="' + id + '">' + esc(textOf(ch)) + '</label>' + (cor === ci ? '<span class="ok">right answer</span>' : '') + '</div>'; }).join('') + '</div></div>'; }
    return '';
  }).join(''); };
  if (k === 'stim') return h + '<h2>' + esc(root.attributes.title) + '</h2>' + body(kidsOf(root, 'qti-stimulus-body')[0]);
  h += '<h2>' + esc(root.attributes.title) + '</h2>';
  kidsOf(root, 'qti-assessment-stimulus-ref').forEach(function (r) { var sp = QtiRp.resolvePackagePath(p, r.attributes.href), sd = files().has(sp) ? parsed(files().get(sp)) : null; h += '<div class="shared"><span class="tab">Shared text · ' + esc(r.attributes.title || base(sp)) + '</span>' + (sd ? kidsOf(kidsOf(sd.root, 'qti-stimulus-body')[0], 'p').map(function (x) { return '<p>' + esc(textOf(x)) + '</p>'; }).join('') : '<p class="err">Not in the package.</p>') + '</div>'; });
  return h + body(kidsOf(root, 'qti-item-body')[0]);
}
function correctOf(root) { var v = null; walk(root, function (e) { if (!v && e.name === 'qti-correct-response') v = kidsOf(e, 'qti-value')[0]; }); return v ? textOf(v) : ''; }
function setCorrect(p, val) { setDoc(p, function (root) { walk(root, function (e) { if (e.name === 'qti-correct-response') kidsOf(e, 'qti-value')[0].children = [{ kind: 'text', value: val }]; }); }); }

/* ---------- shell ---------- */
function curTab() { return S.tabs[S.cur] || S.tabs[0]; }
function renderShell() {
  var t = curTab(), I = S.pkg ? idx() : null, at = S.pkg ? attention() : [];
  $('#tb-title').textContent = (S.pkg ? S.pkgMeta.title + ' — ' + (S.saved || 'not saved yet') : S.loose ? S.loose.name + ' — not in a package' : 'No package open') + ' — QTI Editor';
  var ctx = btn('open', null, svg('i-open') + 'Open…', 'tbtn', 'tb-open');
  if (S.pkg) ctx += (t.t === 'doc' ? btn('goto-list', null, svg('i-list') + 'Packing list', 'tbtn', 'tb-list') + (I.kind[t.path] ? btn('goto-label', t.path, 'Label of this ' + kindWord(t.path), 'tbtn', 'tb-label') : '') : btn('add-files', null, svg('i-plus') + 'Add files…', 'tbtn', 'tb-add')) + btn('check', null, svg('i-zip') + 'Check and save as zip…', 'tbtn', 'tb-check');
  if (S.loose) ctx += btn('pack', null, svg('i-box') + 'Save as a package…', 'tbtn', 'tb-pack');
  setHtml($('#ctx'), ctx); $$('#ctx button').forEach(function (b) { b.tabIndex = -1; });
  $('#v-page').setAttribute('aria-pressed', S.view === 'page'); $('#v-xml').setAttribute('aria-pressed', S.view === 'xml'); $('#showqn').setAttribute('aria-pressed', QN); win.classList.toggle('show-qn', QN);
  /* package panel */
  var f = S.navFilter.trim().toLowerCase(), cur = t.t === 'list' ? '#list' : t.path, nav = '', first = true, row = function (key, label, cnt) { var c = cur === key, tab = S.nav ? S.nav === key : c; var o = '<li><button type="button" id="nv-' + (key === '#list' ? 'list' : rid(key)) + '" data-nav="' + esc(key) + '" tabindex="' + (tab ? 0 : -1) + '"' + (c ? ' aria-current="true"' : '') + '><span>' + esc(label) + '</span>' + (cnt ? '<span class="cnt">' + cnt + '<span class="sr"> not right yet</span></span>' : '') + '</button></li>'; first = false; return o; };
  if (S.pkg) { nav = row('#list', 'Packing list', at.length || ''); [['item', 'Questions'], ['test', 'Tests'], ['stim', 'Shared texts']].forEach(function (g) { var ps = I.paths.filter(function (p) { return I.kind[p] === g[0] && (!f || I.title[p].toLowerCase().indexOf(f) >= 0); }); if (ps.length) nav += '<li class="pkhead">' + g[1] + ' (' + ps.length + ')</li>' + ps.map(function (p) { return row(p, I.title[p], probsAt(p).length ? '!' : ''); }).join(''); }); }
  else if (S.loose) nav = '<li class="pknote">This question is a file on its own. It is not in a package, so there is no packing list.</li><li>' + btn('pack', null, 'Save as a package…', 'btn', 'nv-pack') + '</li>';
  else nav = '<li class="pknote">No package open.</li>';
  setHtml($('#pkglist'), nav); if (S.pkg && !$('#pkglist button[tabindex="0"]')) { var b0 = $('#pkglist button'); if (b0) b0.tabIndex = 0; }
  setHtml($('#doctabs'), S.pkg || S.loose ? S.tabs.map(function (x, i) { return '<button class="doctab" role="tab" type="button" id="tab-' + i + '" data-tab="' + i + '" aria-selected="' + (i === S.cur) + '" tabindex="' + (i === S.cur ? 0 : -1) + '">' + svg(x.t === 'list' ? 'i-list' : 'i-file') + esc(x.t === 'list' ? 'Packing list' : S.pkg ? titleOf(x.path) : x.path) + '</button>'; }).join('') : '');
  setHtml($('#sb-probs'), S.pkg ? (at.length ? svg(at.some(function (p) { return p.sev === 'e'; }) ? 'i-error' : 'i-warn') + at.length + ' not right yet' : svg('i-ok') + 'Nothing to solve') : '–');
  $('#sb-saved').textContent = S.loose ? 'A loose question, not in a package' : !S.pkg ? '' : S.saved && !S.changed ? 'Saved as ' + S.saved : S.saved ? 'Changed since it was saved' : S.report && !S.changed ? S.name + ' · as it arrived' : S.name + ' · Not saved yet';
}
function renderProps() {
  var t = curTab(), I = S.pkg ? idx() : null, p = !S.pkg ? null : t.t === 'doc' ? t.path : S.row && S.pkg.files.has(S.row) ? S.row : null, h;
  if (!S.pkg) h = S.loose ? '<p>A loose question. Save it as a package to give it a label and to send it with its picture.</p>' : '<p class="muted">Open a package to see its properties.</p>';
  else if (!p) { var root = S.pkg.manifest.root; h = '<h3 style="margin-top:0">' + esc(S.pkgMeta.title) + '</h3><dl><dt>File</dt><dd>' + esc(S.name) + '</dd><dt>Arrived as</dt><dd>QTI ' + esc(S.report ? S.report.version : '3.0.1') + '</dd><dt>Saved as</dt><dd>QTI 3.0.1</dd><dt>Lines</dt><dd>' + I.paths.length + '</dd></dl><p class="muted">Put the focus on a line of the packing list to see that file here.</p>' + (QN ? '<h3>In the list of the package</h3><dl><dt>manifest</dt><dd>identifier="' + esc(root.attributes.identifier) + '"' + (root.attributes['xml:base'] ? ' xml:base="' + esc(root.attributes['xml:base']) + '"' : '') + '</dd><dt>schema</dt><dd>' + esc(textOf(kidsOf(metaEl(root), 'schema')[0])) + '</dd><dt>resources</dt><dd>' + I.res.length + '</dd><dt>organizations</dt><dd>empty (PKG-01)</dd></dl>' : '<p class="muted">Turn on “QTI names” to see how the package list (imsmanifest.xml) is written.</p>'); }
  else { var r = I.owner[p] || (I.listed[p] || [])[0], us = users(p), uses = I.uses[p] || [], own = I.owner[p], k = I.kind[p], lst = function (ps, pre) { return ps.length ? ps.map(function (u, i) { return '<button class="lnk" type="button" id="' + pre + i + '" data-a="' + (I.docs.has(u) ? 'open-doc' : 'show-line') + '" data-p="' + esc(u) + '">' + esc(titleOf(u)) + '</button>'; }).join('<br>') : '–'; };
    h = '<h3 style="margin-top:0">' + esc(titleOf(p)) + '</h3>' + (/^image/.test(MEDIA[ext(p)] || '') ? '<img class="thumb" src="' + dataUrl(p) + '" alt="">' : '') + '<dl><dt>Kind</dt><dd>' + kindWord(p) + '</dd><dt>File</dt><dd>' + esc(p) + '</dd><dt>Size</dt><dd>' + plural(files().get(p).length, 'byte') + '</dd><dt>Used by</dt><dd>' + lst(us, 'pu-') + '</dd><dt>Uses</dt><dd>' + lst(uses.filter(function (u) { return S.pkg.files.has(u); }), 'pv-') + '</dd></dl>';
    if (QN) { h += '<h3>In the list of the package</h3>' + (r ? '<dl><dt>resource</dt><dd>identifier="' + esc(r.identifier) + '"</dd><dt>type</dt><dd>' + (own && k !== 'item' && k !== 'test' && k !== 'stim' ? sel(on('pp-type', function (v) { own.element.attributes.type = v; return 'Listed as: ' + v + '.'; }), QtiRp.canonicalResourceType(r.type), RESOURCE_TYPES.slice(0, 12).map(function (x) { return [x[0], x[1] + ' — ' + x[0]]; }), { label: 'Kind in the list of the package' }) : esc(r.type)) + '</dd><dt>href</dt><dd>' + esc(r.href || '–') + (r.element.attributes['xml:base'] ? ' (xml:base ' + esc(r.element.attributes['xml:base']) + ')' : '') + '</dd><dt>file</dt><dd>' + r.files.map(esc).join('<br>') + '</dd><dt>dependency</dt><dd>' + (r.dependencies.map(esc).join('<br>') || '–') + '</dd>' + (r.variants.length ? '<dt>variant</dt><dd>' + r.variants.map(function (v) { return esc(v.attributes.identifierref); }).join(', ') + ' (not written in 3.0.1)</dd>' : '') + '</dl><p class="muted">The editor keeps these right: a file used by one question is a file of that question, a file used by more is a line of its own that they depend on.</p>' : '<p class="err">Not on the list (PKG-01).</p>'); }
    else h += '<p class="muted">Turn on “QTI names” to see how this line is written in the package list.</p>'; }
  setHtml($('#props'), h);
}
function renderMain() {
  var t = curTab(), page = $('#page'), alt = $('#altview');
  if (!S.pkg && !S.loose) { page.hidden = false; alt.hidden = true; setHtml(page, startHtml()); return; }
  if (S.view === 'xml') { page.hidden = true; alt.hidden = false; var x = t.t === 'list' ? QtiRp.writeManifest(S.pkg.manifest, { pretty: true }).xml : text(t.path); setHtml(alt, '<p>' + (t.t === 'list' ? 'imsmanifest.xml — the list of the package as the editor writes it (QTI 3.0.1). Read-only: change the packing list and it changes with it.' : esc(t.path) + ' — read-only.') + '</p><pre id="xml" tabindex="0" aria-label="XML">' + esc(x) + '</pre>'); return; }
  page.hidden = false; alt.hidden = true;
  setHtml(page, '<div class="paper' + (t.t === 'list' ? ' list' : '') + '" id="paper" lang="en">' + (t.t === 'list' ? listHtml() : docHtml(t.path)) + '</div>');
}
function startHtml() { var s = function (k, t, d) { return '<li><button type="button" id="st-' + k + '" data-a="sample" data-p="' + k + '">' + svg(k === 'loose' ? 'i-file' : 'i-box') + '<b>' + t + '</b><small>' + d + '</small></button></li>'; };
  return '<div class="start"><h2>Open</h2><p class="muted">These sample files stand in for the file dialog of your system.</p><ul>' + s('tides', 'Tides-unit5.zip', 'A package from another program: QTI 3.0.0, 8 questions, a test, a shared text and pictures') + s('loose', 'salt-marsh.xml', 'A loose question with a picture next to it, not in a package') + s('big', 'Year-bank.zip', 'A large package: 200 questions, 10 shared texts, 150 media files') + '</ul></div>'; }
function render() {
  H = {}; renderShell(); renderMain(); renderProps();
  if (S.focus) { var e = byId(S.focus); S.focus = null; if (e) { e.focus(); if (e.select && e.id === 'rn') e.select(); } }
}

/* ---------- menus and dialogs ---------- */
var MENU = null;
function openMenu(anchor, items) {
  var m = $('#menu'), r = anchor.getBoundingClientRect(), w = win.getBoundingClientRect(); MENU = { anchor: anchor.id };
  m.innerHTML = items.map(function (it, i) { return it.head ? '<div class="mhead" role="presentation">' + esc(it.head) + '</div>' : '<button type="button" role="menuitem" tabindex="-1" id="mi-' + i + '" data-a="' + it.a + '" data-p="' + esc(it.p == null ? '' : it.p) + '"><span>' + esc(it.label) + '</span>' + (it.hint ? '<span>' + esc(it.hint) + '</span>' : '') + '</button>'; }).join('');
  m.hidden = false; m.style.left = Math.min(r.left - w.left, w.width - 380) + 'px'; var top = r.bottom - w.top + 2; m.style.top = (top + 420 > w.height ? Math.max(8, r.top - w.top - Math.min(420, m.scrollHeight) - 2) : top) + 'px';
  anchor.setAttribute('aria-expanded', 'true'); $('button', m).focus();
}
function closeMenu(refocus) { if (!MENU) return; var a = byId(MENU.anchor); $('#menu').hidden = true; $('#menu').innerHTML = ''; if (a) { a.setAttribute('aria-expanded', 'false'); if (refocus) a.focus(); } MENU = null; }
var DLG = null;
function openDlg(html, focus, back) { DLG = { back: back || (document.activeElement && document.activeElement.id) }; $('#dlg').innerHTML = html; $('#dlg').hidden = false; $('#scrim').hidden = false; var e = byId(focus) || $('#dlg button'); e.focus(); }
function closeDlg(focus) { if (!DLG) return; var back = focus || DLG.back; DLG = null; $('#dlg').hidden = true; $('#dlg').innerHTML = ''; $('#scrim').hidden = true; var e = byId(back); if (e) e.focus(); else S.focus = back; }
var COMPUTER = [['sluice.jpg', 'picture'], ['storm-1953.jpg', 'picture'], ['tide-animation.mp4', 'video']];
function dlgOpen() { openDlg('<h2 id="dlg-h">Open</h2><p class="muted">These sample files stand in for the file dialog of your system. A package opens in this window; the one that is open is closed.</p><ul>' + [['tides', 'Tides-unit5.zip', 'package, QTI 3.0.0, 8 questions'], ['loose', 'salt-marsh.xml', 'a loose question'], ['big', 'Year-bank.zip', 'package, 200 questions']].map(function (s) { return '<li><span><b>' + s[1] + '</b> · ' + s[2] + '</span>' + btn('sample', s[0], 'Open', 'btn', 'op-' + s[0]) + '</li>'; }).join('') + '</ul><div class="acts">' + btn('dlg-close', null, 'Cancel', 'btn', 'dlg-no') + '</div>', 'op-tides'); }
function dlgAdd() { openDlg('<h2 id="dlg-h">Add files to the package</h2><p class="muted">These stand in for the files you would pick on your computer.</p><ul>' + COMPUTER.map(function (f, i) { return '<li><label class="pick"><input type="checkbox" id="af-' + i + '" value="' + f[0] + '"' + (i === 0 ? ' checked' : '') + '> ' + f[0] + ' <span class="muted">· ' + f[1] + '</span></label></li>'; }).join('') + '</ul><p>A file you add is on the packing list at once, as “not used yet”. It is saved with the package, also before a question uses it.</p><div class="acts">' + btn('dlg-close', null, 'Cancel', 'btn', 'dlg-no') + btn('add-go', null, 'Add to the package', 'btn primary', 'dlg-ok') + '</div>', 'af-0'); }
function dlgSupply(missing, replace) { var same = base(missing), list = replace ? [['new-' + same, 'a newer ' + same]] : [[same, 'the same name']].concat([['springtij-foto.jpg', 'another name']]);
  openDlg('<h2 id="dlg-h">' + (replace ? 'Replace ' + esc(same) : 'Add the file for ' + esc(same)) + '</h2><p class="muted">These stand in for the files you would pick on your computer.</p><div role="radiogroup" aria-label="File" class="rows">' + list.map(function (f, i) { return '<div class="row"><label class="pick"><input type="radio" name="sf" id="sf-' + i + '" value="' + esc(f[0]) + '"' + (i === 0 ? ' checked' : '') + '> ' + esc(f[0].replace(/^new-/, '')) + ' <span class="muted">· ' + f[1] + '</span></label></div>'; }).join('') + '</div><p>' + (replace ? 'The file keeps its name and its place, so every question that shows it shows the new one.' : 'A file with another name is added under its own name, and the ' + userWord(users(missing).filter(function (u) { return idx().docs.has(u); })) + ' that showed the missing file will show it.') + '</p><div class="acts">' + btn('dlg-close', null, 'Cancel', 'btn', 'dlg-no') + btn(replace ? 'replace-go' : 'supply-go', missing, 'Use this file', 'btn primary', 'dlg-ok') + '</div>', 'sf-0'); }
function dlgPack() { var t = parsed(S.loose.files.get(S.loose.name)).root.attributes.title, others = Array.from(S.loose.files.keys()).filter(function (p) { return p !== S.loose.name; });
  openDlg('<h2 id="dlg-h">Save as a package</h2><p>A package is one zip with the question, the files it shows and a packing list. The editor writes the list.</p><div class="frow"><label for="pk-title">Title of the package</label>' + inp('pk-title', t) + '<span class="err" id="pk-err"></span></div><p>Goes into the package:</p><ul><li><span>' + esc(S.loose.name) + ' <span class="muted">· the question → items/</span></span></li>' + others.map(function (p) { return '<li><span>' + esc(p) + ' <span class="muted">· the question shows it; found next to the question → images/</span></span></li>'; }).join('') + '</ul><p class="muted">The question keeps pointing at its picture: the editor moves the reference along.</p><div class="acts">' + btn('dlg-close', null, 'Cancel', 'btn', 'dlg-no') + btn('pack-go', null, 'Make the package and check it', 'btn primary', 'dlg-ok') + '</div>', 'pk-title'); }
function dlgBulk() { var ps = Object.keys(S.tick).filter(function (p) { return S.tick[p]; });
  openDlg('<h2 id="dlg-h">Label for ' + plural(ps.length, 'question') + '</h2><p>Fill in only what all of them should get. What you leave empty stays as it is in each question.</p>' + '<div class="frow"><label for="bk-lang">Language</label>' + sel('bk-lang', '', [['', 'leave as it is']].concat(LANGS)) + '</div><div class="frow"><label for="bk-author">Author</label>' + inp('bk-author', '') + '</div><div class="frow"><label for="bk-rights">Rights and licence</label>' + inp('bk-rights', '') + '</div><div class="frow"><label for="bk-status">Status</label>' + sel('bk-status', '', [['', 'leave as it is'], ['draft', 'draft'], ['final', 'final'], ['revised', 'revised']]) + '</div><div class="frow"><label for="bk-goal">Add a learning goal</label>' + inp('bk-goal', '', { ph: 'what the student can do' }) + '</div><div class="frow"><label for="bk-uri">Its web address</label>' + inp('bk-uri', '', { ph: 'https://' }) + '<span class="err" id="bk-err"></span></div><div class="acts">' + btn('dlg-close', null, 'Cancel', 'btn', 'dlg-no') + btn('bulk-go', null, 'Put it on ' + plural(ps.length, 'label'), 'btn primary', 'dlg-ok') + '</div>', 'bk-lang'); }
function dlgCheck(after) {
  var E = S.check = buildExport(), e = E.errors, w = E.warnings, I = idx(), li = function (p, i, k) { return '<li><span>' + esc(p.text) + ' ' + qn(p.rule) + '</span>' + btn('check-goto', k + i, 'Go to it', 'btn', 'cg-' + k + i) + '</li>'; };
  var bad = e.filter(function (p) { return p.at && I.kind[p.at] === 'item'; }).map(function (p) { return p.at; }).filter(function (p, i, a) { return a.indexOf(p) === i; });
  var h = '<h2 id="dlg-h">Check and save as zip</h2><p>' + (after || '') + 'Checked: the list of the package and ' + plural(E.docs, 'document') + ', against the QTI 3.0.1 schema and the rules of QTI. ' + plural(E.files.size, 'file') + ' go into the zip.</p>';
  if (e.length) h += '<p class="sev sev-e" id="ck-e">' + svg('i-error') + plural(e.length, 'error') + '</p><ul>' + e.map(function (p, i) { return li(p, i, 'e'); }).join('') + '</ul>';
  if (w.length) h += '<p class="sev sev-w">' + svg('i-warn') + plural(w.length, 'warning') + '</p><ul>' + w.map(function (p, i) { return li(p, i, 'w'); }).join('') + '</ul>';
  if (!e.length && !w.length) h += '<p class="sev sev-ok" id="ck-ok">' + svg('i-ok') + 'Nothing wrong. Every file is valid QTI 3.0.1.</p>';
  if (E.notWritten.length) h += '<div id="ck-lost"><p class="sev sev-w">' + svg('i-warn') + 'Lost in this zip: QTI 3.0.1 cannot store it</p><ul>' + E.notWritten.map(function (n) { return n.variants.map(function (v) { return '<li>That ' + esc(q(base(v.file))) + ' is another version of ' + esc(q(base(n.file))) + (v.fields.length ? ', and how it is described: ' + esc(v.fields.join('; ')) : '') + '. Both files are in the zip. ' + qn('cpext:variant · afa:accessForAllResource') + '</li>'; }).join(''); }).join('') + '</ul><p class="muted">Write it down somewhere else if you need it. It stays in the editor as long as this package is open.</p></div>';
  if (e.length) h += '<div class="box"><p><b>Solve it first, or save anyway?</b></p><p>The zip you save is valid QTI either way, and nothing is lost. But whoever opens it gets the ' + (e.length === 1 ? 'error' : 'errors') + ' with it' + (bad.length ? ': ' + nameList(bad, 3) + ' will not work as meant in a test' : '') + '.</p>' + (bad.length ? '<label class="pick"><input type="checkbox" id="ck-draft" checked> Mark ' + esc(nameList(bad, 3)) + ' as a draft in ' + (bad.length === 1 ? 'its label' : 'their labels') + ', so that it shows as not finished ' + qn('lom:lifeCycle/status = draft (ADR 0013)') + '</label>' : '') + '</div><div class="acts">' + btn('dlg-close', null, 'Cancel', 'btn', 'dlg-no') + btn('save-anyway', null, 'Save anyway', 'btn', 'ck-any') + btn('check-goto', 'e0', 'Solve it first', 'btn primary', 'ck-solve') + '</div>';
  else h += '<div class="acts">' + btn('dlg-close', null, 'Cancel', 'btn', 'dlg-no') + btn('save-go', null, 'Save as zip', 'btn primary', 'ck-save') + '</div>';
  openDlg(h, e.length ? 'ck-solve' : 'ck-save', DLG ? DLG.back : null);
}
function saveZip(E) {
  var name = (slug(S.pkgMeta.title) || 'package') + '-' + stamp() + '.zip';
  try { if (!window.__qeNoDownload) { var a = document.createElement('a'); a.href = URL.createObjectURL(zip(E.files)); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); } } catch (err) { /* a browser that refuses downloads from a file: the zip is still built */ }
  S.exported = E.files; S.saved = name; S.changed = false; S.name = name; return name;
}

/* ---------- actions ---------- */
function showList(focus) { S.cur = 0; S.view = 'page'; if (focus) S.focus = focus; }
function reveal(p) { var g = group(p); S.fold[g] = false; if (!matches(p)) { S.filter = ''; S.show = 'all'; } S.limit[g] = true; S.row = p; S.col = 'name'; }
function openDoc(p) { var i = S.tabs.findIndex(function (t) { return t.path === p; }); if (i < 0) { S.tabs.push({ t: 'doc', path: p }); i = S.tabs.length - 1; } S.cur = i; S.view = 'page'; S.focus = 'tab-' + i; }
function nextLine(p, delta) { var v = visibleLines(), i = v.indexOf(p); return v[Math.max(0, Math.min(v.length - 1, i + delta))]; }
function focusLine(p) { S.row = p; S.focus = (S.col === 'tick' && byId('tk-' + rid(p)) ? 'tk-' : 'ln-') + rid(p); }
function afterSolve() { if (S.solved.stray && S.solved.missing) done('p3'); }
var A = {
  sample: function (k) { closeDlg(); var r;
    if (k === 'tides') { r = openPackage('Tides-unit5.zip', toMap(FIX.tides)); if (r.error) return tell('This file cannot be read as a package: ' + r.error); S.focus = 'ar-adapted'; tell('Opened Tides-unit5.zip, a QTI 3.0.0 package. It could be read completely. The arrival report says what was adapted (' + S.report.adapted.length + '), what was kept as it arrived (' + S.report.kept.length + ') and what is not right yet (' + attention().length + ').'); }
    else if (k === 'loose') { openLoose('salt-marsh.xml', toMap(FIX.loose)); S.focus = 'tb-pack'; tell('Opened salt-marsh.xml, a question on its own. It is not in a package.'); }
    else { bigPackage(); S.focus = 'pl-filter'; tell('Opened Year-bank.zip: ' + idx().paths.length + ' files. The groups are folded; type in “Find” or open a group.'); } },
  open: function () { dlgOpen(); }, 'dlg-close': function () { closeDlg(); },
  'menu-file': function () { openMenu(byId('m-file'), [{ label: 'Open…', hint: 'Ctrl+O', a: 'open' }].concat(S.pkg ? [{ label: 'Add files to the package…', a: 'add-files' }, { label: 'Check and save as zip…', hint: 'Ctrl+Shift+S', a: 'check' }, { label: 'Packing list', hint: 'Ctrl+Alt+P', a: 'goto-list' }] : S.loose ? [{ label: 'Save as a package…', hint: 'Ctrl+Shift+S', a: 'pack' }] : [])); },
  view: function (v) { S.view = v; S.focus = 'v-' + v; }, qn: function () { QN = !QN; tell(QN ? 'QTI names are shown next to every line and field.' : 'QTI names are hidden.'); },
  arr: function (k) { S.arr[k] = !S.arr[k]; if (S.arr[k]) done('p1'); }, 'arr-hide': function () { S.arr.open = false; S.focus = 'ar-show'; }, 'arr-show': function () { S.arr.open = true; S.focus = 'ar-adapted'; },
  'goto-attn': function () { showList(attention().length ? 'fx-0-a' : 'attn-h'); tell(attention().length ? plural(attention().length, 'thing is', 'things are') + ' not right yet. Each has its solution next to it.' : 'Nothing to solve.'); },
  'goto-list': function () { showList(S.row && S.pkg.files.has(S.row) ? 'ln-' + rid(S.row) : 'lb-pkg'); },
  'goto-label': function (p) { reveal(p); S.open[p] = true; showList('f-' + rid(p) + '-title'); tell('The label of ' + q(titleOf(p)) + ', on the packing list.'); },
  'show-line': function (p) { reveal(p); showList('ln-' + rid(p)); },
  'pkg-label': function () { S.open[''] = !S.open['']; S.focus = S.open[''] ? 'f-pkg-title' : 'lb-pkg'; },
  fold: function (g) { S.fold[g] = !isFolded(g); }, more: function (g) { S.limit[g] = true; }, 'find-clear': function () { S.filter = ''; S.show = 'all'; S.focus = 'pl-filter'; },
  'open-doc': function (p) { if (!S.pkg.files.has(p)) return; openDoc(p); closeDlg(); var pr = probsAt(p).filter(function (x) { return x.type === 'doc'; }); tell('Opened ' + q(titleOf(p)) + '.' + (pr.length ? ' ' + pr[0].text : '')); if (pr.some(function (x) { return x.rule === 'AUTH-11'; })) S.focus = 'FIRSTRADIO'; },
  /* not right yet */
  'fix-remove': function (p) { change(function () { removePath(p); }); S.solved.stray = 1; afterSolve(); S.focus = 'attn-h'; tell(q(base(p)) + ' is removed from the package. Ctrl+Z puts it back.'); },
  'fix-keep': function (p) { change(function () { listFile(p); S.added[p] = 0; }); S.solved.stray = 1; afterSolve(); reveal(p); S.focus = 'ln-' + rid(p); tell(q(base(p)) + ' stays in the package and is on the list now, as “not used yet”.'); },
  'fix-langs': function () { change(function () { S.langAuto.all = 1; }); afterSolve(); S.focus = 'attn-h'; tell('Every language the questions use is named in the labels now. The editor keeps that list right from here on.'); },
  'fix-add': function (p) { dlgSupply(p); }, 'fix-unlist': function (p) { change(function () { QtiRp.removeFile(S.pkg, p); }); S.focus = 'attn-h'; tell(q(base(p)) + ' is taken off the list.'); },
  'fix-unlink': function (p) { var us = users(p).filter(function (u) { return idx().docs.has(u); }); change(function () { unlink(p); QtiRp.removeFile(S.pkg, p); }); S.solved.missing = 1; afterSolve(); S.focus = 'attn-h'; tell('The missing ' + (MEDIA[ext(p)] ? 'picture' : 'file') + ' is taken out of ' + nameList(us) + '.'); },
  'supply-go': function (p) { var v = $('#dlg input[name="sf"]:checked').value, us = users(p).filter(function (u) { return idx().docs.has(u); }), png = Uint8Array.from(atob(FIX.PNG), function (c) { return c.charCodeAt(0); });
    change(function () { if (v === base(p)) QtiRp.addFile(S.pkg, p, png); else { var f = addFiles([{ name: v, bytes: png }])[0]; S.added[f.path] = 0; repoint(p, f.path); } }); S.solved.missing = 1; afterSolve(); closeDlg('attn-h'); S.focus = 'attn-h'; tell(q(v) + ' is in the package now. ' + nameList(us) + ' ' + (us.length === 1 ? 'shows' : 'show') + ' it.'); },
  'replace': function (p) { dlgSupply(p, true); }, 'replace-go': function (p) { change(function () { S.pkg.files.set(p, new Uint8Array(S.pkg.files.get(p))); }); closeDlg(); tell(q(base(p)) + ' is replaced. ' + (users(p).length ? userWord(users(p)) + ' ' + (users(p).length === 1 ? 'shows' : 'show') + ' the new file.' : '')); },
  'add-files': function () { dlgAdd(); },
  'add-go': function () { var names = $$('#dlg input[type="checkbox"]:checked').map(function (c) { return c.value; }); if (!names.length) return closeDlg(); var png = Uint8Array.from(atob(FIX.PNG), function (c) { return c.charCodeAt(0); }), fs = change(function () { return addFiles(names.map(function (n) { return { name: n, bytes: png }; })); }); showList(); reveal(fs[0].path); closeDlg('ln-' + rid(fs[0].path)); S.focus = 'ln-' + rid(fs[0].path); tell(plural(fs.length, 'file') + ' added: ' + fs.map(function (f) { return f.path; }).join(', ') + '. Not used yet; saved with the package all the same.'); },
  /* a line */
  rename: function (p) { S.rename = p; S.renameErr = ''; S.row = p; S.focus = 'rn'; tell('Rename ' + base(p) + '. Type the new name and press Enter. Esc cancels.'); },
  'rename-cancel': function (p) { S.rename = null; S.focus = 'ln-' + rid(p); },
  'rename-ok': function (p) { var name = byId('rn').value.trim(), err = validName(name, p), to = (dir(p) ? dir(p) + '/' : '') + name + (ext(p) ? '.' + ext(p) : '');
    if (err) { S.renameErr = err; S.focus = 'rn'; tell(err); return; } S.rename = null; if (to === p) { S.focus = 'ln-' + rid(p); return; }
    var us = users(p).filter(function (u) { return idx().docs.has(u); }), docs = change(function () { return movePath(p, to); }); if (us.length >= 3) done('p2'); reveal(to); S.focus = 'ln-' + rid(to);
    tell(q(base(p)) + ' is now ' + q(base(to)) + '. ' + (docs.length ? userWord(docs) + ' ' + (docs.length === 1 ? 'points' : 'point') + ' to the new name: ' + nameList(docs, 6) + '.' : 'Nothing pointed to it.') + ' Ctrl+Z undoes it.'); },
  move: function (p) { S.moving = p; S.moveErr = ''; S.open[p] = true; S.focus = 'mv'; }, 'move-cancel': function (p) { S.moving = null; S.focus = 'cb-mv-' + rid(p); },
  'move-go': function (p) { var d = byId('mv').value.trim().replace(/^\/+|\/+$/g, ''), to = (d ? d + '/' : '') + base(p);
    if (/[\\:*?"<>|\s]/.test(d) || /(^|\/)\.\.?(\/|$)/.test(d)) { S.moveErr = 'A folder name has letters, digits, - and _; folders are separated with /.'; S.focus = 'mv'; return tell(S.moveErr); }
    S.moving = null; if (to === p) { S.focus = 'cb-mv-' + rid(p); return; } if (S.pkg.files.has(to)) { S.moving = p; S.moveErr = 'That folder already has a file with this name.'; S.focus = 'mv'; return tell(S.moveErr); }
    var docs = change(function () { return movePath(p, to); }); reveal(to); S.focus = 'cb-mv-' + rid(to); tell(q(base(p)) + ' is moved to ' + (d || 'the top of the package') + '. ' + (docs.length ? userWord(docs) + ' followed.' : '')); },
  remove: function (p) { var docs = users(p).filter(function (u) { return idx().docs.has(u); }); if (docs.length) { S.confirm = p; S.open[p] = true; S.row = p; S.focus = 'cf-no'; return tell(userWord(docs) + ' use this ' + kindWord(p) + '. Choose whether to remove it and take it out of them.'); } A['remove-go'](p); },
  'remove-cancel': function (p) { S.confirm = null; S.focus = 'cb-rm-' + rid(p); },
  'remove-go': function (p) { var nx = nextLine(p, 1) === p ? nextLine(p, -1) : nextLine(p, 1), name = titleOf(p), docs = users(p).filter(function (u) { return idx().docs.has(u); }); S.confirm = null; change(function () { removePath(p, true); }); if (nx && nx !== p && S.pkg.files.has(nx)) focusLine(nx); else S.focus = 'ct-add'; tell(q(name) + ' is removed' + (docs.length ? ' and taken out of ' + nameList(docs, 6) : '') + '. Ctrl+Z puts it back.'); },
  /* the label */
  'line-menu': function (key) { var L = labelOf(key), items = []; CATS.forEach(function (c) { var ds = LINES.filter(function (d) { return !d.common && (d.cat === c[0] || (d.cat === '' && d.el === c[0])); }).sort(function (a, b) { return (a.na || 0) - (b.na || 0); }); if (!ds.length) return; items.push({ head: c[1] }); ds.forEach(function (d) { items.push({ label: d.label, hint: d.na ? 'not advised for QTI' : '', a: 'line-add', p: key + '|' + d.k }); }); }); openMenu(byId('f-' + (key ? rid(key) : 'pkg') + '-add'), items); },
  'line-add': function (arg) { var a = arg.split('|'), key = a[0], L = labelOf(key), prim = (key ? autoOf(key) : pkgAuto()).language || '', l; closeMenu(); snap(); l = Label.add(L, a[1], S.lang[key] || prim); S.rev++; var d = LINE[a[1]], f = 'f-' + (key ? rid(key) : 'pkg') + '-' + l.id + '-'; S.focus = f + (d.fields ? d.fields.filter(function (x) { return !x.hidden; })[0].k : 'v'); tell('A line “' + d.label + '” is added to the label.' + (d.na ? ' The QTI profile advises against this line; it is written all the same.' : '')); },
  'line-remove': function (arg) { var a = arg.split('|'), L = labelOf(a[0]); change(function () { L.lines = L.lines.filter(function (l) { return l.id !== a[1]; }); }); S.focus = 'f-' + (a[0] ? rid(a[0]) : 'pkg') + '-add'; tell('The line is removed from the label.'); },
  'kept-remove': function (arg) { var a = arg.split('|'), L = labelOf(a[0]); change(function () { L.kept.splice(+a[1], 1); }); S.focus = 'f-' + (a[0] ? rid(a[0]) : 'pkg') + '-add'; tell('The line from another program is removed.'); },
  'goal-add': function (key) { var L = labelOf(key), g; snap(); g = { id: 'g' + (++L.n), label: '', uri: '', guid: '', provider: '', region: '', version: '' }; L.goals.push(g); S.rev++; S.focus = 'f-' + (key ? rid(key) : 'pkg') + '-' + g.id + '-label'; tell('A learning goal is added. Give it a name and the web address of the goal.'); },
  'goal-remove': function (arg) { var a = arg.split('|'), L = labelOf(a[0]); change(function () { L.goals = L.goals.filter(function (g) { return g.id !== a[1]; }); }); S.focus = 'f-' + (a[0] ? rid(a[0]) : 'pkg') + '-goal-add'; tell('The learning goal is removed.'); },
  'goal-more': function (gid) { S.glm[gid] = 1; }, 'goal-for': function (key) { S.glm[key + '#for'] = 1; S.focus = 'f-' + (key ? rid(key) : 'pkg') + '-gfl'; },
  'bring-in': function (key) { var L = labelOf(key), ex = L.external; change(function () { ex.label.lines.forEach(function (l) { var d = LINE[l.d], mine = d && Label.line(L, l.d, l.lang); if (mine && !d.fields) mine.v[''] = mine.v[''] ? mine.v[''] + ', ' + l.v[''] : l.v['']; else { l.id = 'l' + (++L.n); L.lines.push(l); } }); L.kept = L.kept.concat(ex.label.kept); L.external = null; removePath(ex.path); }); S.focus = 'f-' + rid(key) + '-description'; tell('The lines of ' + base(ex.path) + ' are in the label now, and the file is gone from the package.'); },
  'bulk-label': function () { dlgBulk(); }, 'bulk-clear': function () { S.tick = {}; S.focus = 'pl-filter'; },
  'bulk-go': function () { var ps = Object.keys(S.tick).filter(function (p) { return S.tick[p]; }), v = function (id) { return byId(id).value.trim(); }, lang = v('bk-lang'), au = v('bk-author'), ri = v('bk-rights'), st = v('bk-status'), gl = v('bk-goal'), uri = v('bk-uri');
    if (uri && !/^https?:\/\/\S+$/.test(uri)) { byId('bk-err').textContent = 'The address of a learning goal starts with https:// and has no spaces.'; byId('bk-uri').focus(); return; }
    change(function () { ps.forEach(function (p) { var L = labelOf(p), prim = autoOf(p).language || ''; if (lang) setDoc(p, function (root) { root.attributes['xml:lang'] = lang; }); if (au) setLine(L, LINE.author, prim, 'name', au); if (ri) setLine(L, LINE.rights, lang || prim, '', ri); if (st) setLine(L, LINE.status, prim, '', st); if (gl || uri) L.goals.push({ id: 'g' + (++L.n), label: gl, uri: uri, guid: '', provider: '', region: '', version: '' }); }); });
    closeDlg('bulk-go'); S.focus = 'bulk-go'; tell('The labels of ' + plural(ps.length, 'question') + ' are changed. Ctrl+Z undoes it for all of them.'); },
  /* saving */
  check: function () { if (S.loose) return dlgPack(); if (!S.pkg) return; dlgCheck(); tell(S.check.errors.length ? 'The check found ' + plural(S.check.errors.length, 'error') + '. Solve it first, or save anyway.' : 'The check found nothing wrong. Save as zip.'); },
  'check-goto': function (arg) { var p = (arg.charAt(0) === 'e' ? S.check.errors : S.check.warnings)[+arg.slice(1)]; done('p5'); closeDlg(); if (p && p.type === 'doc' && p.at) { A['open-doc'](p.at); } else A['goto-attn'](); },
  'save-anyway': function () { var E = S.check, I = idx(), bad = E.errors.filter(function (p) { return p.at && I.kind[p.at] === 'item'; }).map(function (p) { return p.at; }), mark = byId('ck-draft') && byId('ck-draft').checked;
    if (mark && bad.length) { change(function () { bad.forEach(function (p) { setLine(labelOf(p), LINE.status, autoOf(p).language || '', '', 'draft'); }); }); E = buildExport(); }
    var name = saveZip(E); done('p5'); if (DONE.loosePacked) done('p6'); closeDlg('sv-go'); showList('sv-go'); tell('Saved as ' + name + ' with ' + plural(E.errors.length, 'error') + (mark && bad.length ? '. ' + nameList(bad, 3) + ' is marked as a draft.' : '.')); },
  'save-go': function () { var name = saveZip(S.check); if (DONE.loosePacked) done('p6'); closeDlg('sv-go'); showList('sv-go'); tell('Saved as ' + name + ': ' + plural(S.check.files.size, 'file') + ', all valid QTI 3.0.1.'); },
  pack: function () { dlgPack(); },
  'pack-go': function () { var t = byId('pk-title').value.trim(); if (!t) { byId('pk-err').textContent = 'A package needs a title.'; byId('pk-title').focus(); return; } var moved = packLoose(t); DONE.loosePacked = 1; DLG.back = 'sv-go'; render(); dlgCheck('A package was made around the question: ' + moved.join(', ') + '. '); tell('A package was made around the question, with its picture. ' + (S.check.errors.length ? 'The check found ' + plural(S.check.errors.length, 'error') + '.' : 'The check found nothing wrong. Save as zip.')); }
};
function run(a, p) {
  var fn = A[a]; if (!fn) return; if (MENU && a !== 'line-add' && a !== 'menu-file') closeMenu(); fn(p);
  /* a dialog or a menu that is open keeps the focus */
  if (DLG || MENU) { S.focus = null; H = {}; renderShell(); renderMain(); renderProps(); return; }
  var radio = S.focus === 'FIRSTRADIO'; if (radio) S.focus = null; render(); if (radio) { var r = $('#page input[type="radio"]:checked') || $('#page input[type="radio"]'); if (r) r.focus(); }
}

/* ---------- events ---------- */
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-a]'), ln, nv, tb;
  if (MENU && !e.target.closest('#menu') && !(b && b.dataset.a === 'menu-file')) closeMenu();
  if (b) return run(b.dataset.a, b.dataset.p);
  if ((ln = e.target.closest('[data-line]'))) { var p = ln.dataset.line; S.open[p] = !S.open[p]; S.row = p; S.col = 'name'; render(); return; }
  if ((nv = e.target.closest('[data-nav]'))) { S.nav = nv.dataset.nav; if (nv.dataset.nav === '#list') showList(); else openDoc(nv.dataset.nav); S.focus = nv.id; render(); return; }
  if ((tb = e.target.closest('[data-tab]'))) { S.cur = +tb.dataset.tab; S.view = 'page'; render(); }
});
document.addEventListener('change', function (e) {
  var el = e.target, fn = H[el.id];
  if (el.dataset.tick) { S.tick[el.dataset.tick] = el.checked; S.focus = el.id; render(); return tell(plural(Object.keys(S.tick).filter(function (p) { return S.tick[p]; }).length, 'question') + ' ticked.'); }
  if (!fn) return; var v = el.type === 'checkbox' ? el.checked : el.value, prev = S.undo, r;
  if (el.tagName === 'INPUT' && el.type !== 'checkbox' && el.type !== 'radio') { if (el._done === v) return; el._done = v; }
  S.typing = false; S.err = null;
  if (fn.ui) r = fn(v); else if (S.pkg) { snap(); r = fn(v); if (r && r.err) S.undo = prev; else commit(); } else r = fn(v);
  if (r && r.err) { S.err = { id: el.id, text: r.err }; render(); el.focus(); return tell(r.err); }
  if (S.titled && S.langed && S.goalUri) done('p4');
  var keep = document.activeElement && document.activeElement.id; render(); if (keep && byId(keep) && document.activeElement !== byId(keep)) byId(keep).focus();
  if (typeof r === 'string' && r) tell(r);
});
document.addEventListener('input', function (e) {
  var el = e.target; S.typing = true;
  if (el.id === 'pl-filter') { S.filter = el.value; render(); var n = visibleLines().length; clearTimeout(S.ft); S.ft = setTimeout(function () { tell(plural(n, 'line') + ' shown.'); }, 400); }
  if (el.id === 'pkg-filter') { S.navFilter = el.value; render(); }
});
document.addEventListener('focusin', function (e) {
  var ln = e.target.closest && (e.target.closest('[data-line]') || e.target.closest('[data-tick]')), p = ln && (ln.dataset.line || ln.dataset.tick), col = ln && ln.dataset.tick ? 'tick' : 'name';
  if (!p || (S.row === p && S.col === col)) return; S.row = p; S.col = col;
  $$('#page .line').forEach(function (li) { var mine = li.id === 'li-' + rid(p); li.classList.toggle('cur', mine); var nb = $('.lname', li), tk = $('input[data-tick]', li); if (nb) nb.tabIndex = mine && col === 'name' ? 0 : -1; if (tk) tk.tabIndex = mine && col === 'tick' ? 0 : -1; if (mine && tk && nb) { if (col === 'name') tk.tabIndex = -1; } });
  renderProps();
});
function roving(e, sel2, keys) { var list = $$(sel2).filter(function (b) { return b.offsetParent; }), i = list.indexOf(document.activeElement), k = e.key, n = k === keys[0] ? i + 1 : k === keys[1] ? i - 1 : k === 'Home' ? 0 : k === 'End' ? list.length - 1 : null; if (n == null || i < 0) return false; e.preventDefault(); list[(n + list.length) % list.length].focus(); return true; }
document.addEventListener('keydown', function (e) {
  var t = e.target, k = e.key, mod = e.ctrlKey || e.metaKey;
  if (MENU) { if (k === 'Escape') { e.preventDefault(); return closeMenu(true); } if (k === 'Tab') { e.preventDefault(); return; } if (roving(e, '#menu button', ['ArrowDown', 'ArrowUp'])) return; }
  if (DLG) { if (k === 'Escape') { e.preventDefault(); closeDlg(); return; }
    if (k === 'Tab') { var fs = $$('#dlg button, #dlg input, #dlg select').filter(function (x) { return x.offsetParent; }), i = fs.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); fs[fs.length - 1].focus(); } else if (!e.shiftKey && i === fs.length - 1) { e.preventDefault(); fs[0].focus(); } }
    if (k === 'Enter' && t.tagName === 'INPUT' && t.type !== 'checkbox' && t.type !== 'radio') { e.preventDefault(); var ok = byId('dlg-ok'); if (ok) ok.click(); } return; }
  if (mod && !e.altKey && k.toLowerCase() === 'o') { e.preventDefault(); return run('open'); }
  if (mod && e.shiftKey && k.toLowerCase() === 's') { e.preventDefault(); return run('check'); }
  if (mod && e.altKey && k.toLowerCase() === 'p' && S.pkg) { e.preventDefault(); return run('goto-list'); }
  if (mod && e.altKey && k.toLowerCase() === 'l' && S.pkg) { e.preventDefault(); var ct = curTab(); if (ct.t === 'doc') return run('goto-label', ct.path); if (S.row) { S.open[S.row] = true; S.focus = 'f-' + rid(S.row) + '-title'; return render(); } return run('pkg-label'); }
  if (mod && !e.shiftKey && !e.altKey && k.toLowerCase() === 'z' && !(t.tagName === 'INPUT' && S.typing)) { e.preventDefault(); if (undo()) { render(); if (!document.activeElement || document.activeElement === document.body) (byId('attn-h') || byId('tab-0')).focus(); tell('Undone.'); } else tell('Nothing to undo.'); return; }
  if (k === 'F8' && S.pkg) { e.preventDefault(); var at = $$('#attn li'), ci = at.findIndex(function (li) { return li.contains(document.activeElement); }); if (curTab().t !== 'list' || !at.length) return run('goto-attn'); var nx = at[(ci + 1) % at.length], fb = $('button, select', nx); if (fb) fb.focus(); return tell(nx.textContent.replace(/\s+/g, ' ').trim()); }
  if (k === 'F6') { e.preventDefault(); var regs = [['.commands', '#v-page'], ['nav.pkg', '#pkglist button[tabindex="0"], #pkglist button'], ['main.doc', '#page .lname[tabindex="0"], #page button, #page input, #xml'], ['aside.props', '#props button, #props select, #props-h'], ['.statusbar', '#sb-probs']], ri = regs.findIndex(function (r) { return document.activeElement.closest(r[0]); }), j, el;
    for (j = 1; j <= regs.length; j++) { el = $(regs[(ri + (e.shiftKey ? -j : j) + regs.length * 2) % regs.length][1]); if (el) { if (el.id === 'props-h') el.tabIndex = -1; el.focus(); break; } } return; }
  if (k === 'Escape') { if (S.rename) { e.preventDefault(); return run('rename-cancel', S.rename); } if (S.confirm) { e.preventDefault(); return run('remove-cancel', S.confirm); } if (S.moving) { e.preventDefault(); return run('move-cancel', S.moving); } }
  if (t.id === 'rn') { if (k === 'Enter') { e.preventDefault(); run('rename-ok', S.rename); } return; }
  if (t.id === 'mv' && k === 'Enter') { e.preventDefault(); return run('move-go', S.moving); }
  if (k === 'Enter' && t.tagName === 'INPUT' && t.type !== 'checkbox' && t.type !== 'radio' && H[t.id]) { t.dispatchEvent(new Event('change', { bubbles: true })); return; }
  var p = t.dataset && (t.dataset.line || t.dataset.tick);
  if (p) {
    if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Home' || k === 'End') { e.preventDefault(); var v = visibleLines(), to = k === 'Home' ? v[0] : k === 'End' ? v[v.length - 1] : nextLine(p, k === 'ArrowDown' ? 1 : -1), el2 = (S.col === 'tick' && byId('tk-' + rid(to))) || byId('ln-' + rid(to)); if (el2) el2.focus(); return; }
    if (k === 'ArrowRight' && t.dataset.line && !S.open[p]) { e.preventDefault(); S.open[p] = true; return render(); }
    if (k === 'ArrowLeft' && t.dataset.line && S.open[p]) { e.preventDefault(); S.open[p] = false; return render(); }
    if ((k === 'ArrowLeft' || k === 'ArrowRight') && byId('tk-' + rid(p))) { e.preventDefault(); (k === 'ArrowLeft' ? byId('tk-' + rid(p)) : byId('ln-' + rid(p))).focus(); return; }
    if (k === 'F2') { e.preventDefault(); return run('rename', p); }
    if (k === 'Delete') { e.preventDefault(); return run('remove', p); }
    if (k === 'Enter' && mod && idx().docs.has(p)) { e.preventDefault(); return run('open-doc', p); }
  }
  if (t.closest('#menubar') && roving(e, '#menubar .top', ['ArrowRight', 'ArrowLeft'])) return;
  if (t.closest('#menubar') && k === 'ArrowDown' && t.id === 'm-file') { e.preventDefault(); return run('menu-file'); }
  if (t.closest('#toolbar') && roving(e, '#toolbar button', ['ArrowRight', 'ArrowLeft'])) return;
  if (t.closest('#doctabs') && roving(e, '#doctabs .doctab', ['ArrowRight', 'ArrowLeft'])) { document.activeElement.click(); var nt = byId('tab-' + S.cur); if (nt) nt.focus(); return; }
  if (t.closest('#pkglist') && roving(e, '#pkglist button', ['ArrowDown', 'ArrowUp'])) return;
});
window.__qe = {
  S: function () { return S; }, xml: function (p) { return text(p); }, manifest: function () { return QtiRp.writeManifest(S.pkg.manifest, { pretty: true }).xml; },
  exported: function () { var o = {}; (S.exported || new Map()).forEach(function (b, p) { if (/\.xml$/.test(p)) o[p] = QtiRp.bytesToText(b); else o[p] = null; }); return o; },
  problems: function () { return S.pkg ? attention().map(function (p) { return { rule: p.rule, key: p.key, type: p.type, path: p.path, at: p.at, sev: p.sev, text: p.text }; }) : []; },
  paths: function () { return S.pkg ? idx().paths : []; }, resources: function () { return idx().res.map(function (r) { return { id: r.identifier, type: r.type, href: r.href, files: r.files, deps: r.dependencies }; }); }, done: function () { return Object.keys(DONE); }
};
render(); (byId('st-tides') || document.body).focus();
