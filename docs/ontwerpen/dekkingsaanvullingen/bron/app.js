// Coverage additions (audit points 1, 2, 4, 5): four small fragments that complete decided designs.
// Each fragment edits the XML DOM of its own sample item; the XML panel shows what the editor writes.
const SAMPLES = /*SAMPLES*/null;
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const D = {}; for (const [k, x] of Object.entries(SAMPLES)) D[k] = new DOMParser().parseFromString(x, 'application/xml');
const q = (d, sel) => [...d.getElementsByTagNameNS('*', sel)];
const mk = (d, name, attrs = {}) => { const e = d.createElementNS(NS, name); for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== '') e.setAttribute(k, v); return e; };
const S = { menu: null, sub: false, dlg: null, objSel: false, done: {}, f2: { fx: null, err: '' }, f4: { more: false, other: false }, focusAfter: null };
function say(m) { const l = $('#live'); l.textContent = ''; setTimeout(() => { l.textContent = m; }, 30); }
function xmlOf(k) { return new XMLSerializer().serializeToString(D[k]); }
/** The part of the item that changed, pretty enough to read; the full item is written by qte.xml(). */
function snippet(el) { if (!el) return ''; return new XMLSerializer().serializeToString(el).replace(/ xmlns(:\w+)?="[^"]*"/g, (m, p) => (p && p !== ':xsi' ? m : '')).replace(/></g, '>\n<'); }
const LEN = /^[0-9]+%?$/; const MIME = /^[\x21-\x7e]+\/[\x21-\x7e]+$/;
const mimeOk = (s) => MIME.test(s) && !/[()<>@,;:\\"[\]?=]/.test(s.replace('/', ''));

// ---- render with focus kept by data-k ----------------------------------------------------------------------------
function render() {
  const k = document.activeElement?.dataset?.k; const want = S.focusAfter || k; S.focusAfter = null;
  $('#f1').innerHTML = f1(); $('#f2').innerHTML = f2(); $('#f3').innerHTML = f3(); $('#f4').innerHTML = f4(); $('#f5').innerHTML = f5();
  const el = want && document.querySelector(`[data-k="${CSS.escape(want)}"]`); if (el && document.activeElement !== el) el.focus();
  for (const p of ['p1', 'p2', 'p3', 'p4', 'p5']) $('#' + p).classList.toggle('done', !!S.done[p]);
}
const xmlPanel = (id, el, label) => `<div class="xmlv"><h3 id="${id}-x">QTI that is written: ${h(label)}</h3><pre tabindex="0" role="region" aria-labelledby="${id}-x" data-k="${id}-xml">${h(snippet(el))}</pre></div>`;
const win = (title, inner) => `<div class="window frag-w"><div class="titlebar"><span>${h(title)} — QTI Editor</span></div>${inner}</div>`;

// =================================================================================================================
// 1 · Embedded object (step 2)
const objEl = () => q(D.f1, 'object')[0];
const KIND = { DATA: 'Text', REF: 'File or address' };
function paramRows(params, pre) {
  return `<table class="prm"><caption class="sr">Parameters</caption><thead><tr><th scope="col">Name</th><th scope="col">Value</th><th scope="col">Kind</th><th scope="col">Type (files)</th><th scope="col"><span class="sr">Remove</span></th></tr></thead><tbody>${params.map((p, i) => `<tr>
    <td><input class="inp" data-${pre}p="${i}" data-f="name" data-k="${pre}-pn-${i}" aria-label="Name of parameter ${i + 1}" value="${h(p.name)}"${p.bad ? ' aria-invalid="true"' : ''}></td>
    <td><input class="inp" data-${pre}p="${i}" data-f="value" data-k="${pre}-pv-${i}" aria-label="Value of parameter ${i + 1}" value="${h(p.value)}"></td>
    <td><select class="sel" data-${pre}p="${i}" data-f="valuetype" data-k="${pre}-pk-${i}" aria-label="Kind of parameter ${i + 1}">${Object.entries(KIND).map(([v, l]) => `<option value="${v}"${p.valuetype === v ? ' selected' : ''}>${l}</option>`).join('')}</select></td>
    <td><input class="inp" data-${pre}p="${i}" data-f="type" data-k="${pre}-pt-${i}" aria-label="Type of the file of parameter ${i + 1}" value="${h(p.type)}"${p.valuetype === 'REF' ? '' : ' disabled'}></td>
    <td><button type="button" class="btn small" data-${pre}rm="${i}" data-k="${pre}-pr-${i}" aria-label="Remove parameter ${i + 1}">×</button></td></tr>`).join('')}</tbody></table>
    <button type="button" class="btn small" data-${pre}add="1" data-k="${pre}-padd">Add parameter</button>`;
}
const MENU1 = [['Picture…'], ['Audio or video…'], ['Equation…', 'Alt+='], '-', ['More', null, true]];
const MORE1 = [['Ruby text…'], ['Shared fragment (XInclude)…'], ['Embedded object (old)…', null, false, 'object']];
function f1() {
  const o = objEl();
  const menu = S.menu === 1 ? `<ul class="menu" role="menu" aria-label="Insert">${MENU1.map((m, i) => m === '-' ? '<li role="separator" class="msep"></li>' : `<li role="none" style="position:relative"><button class="mi" role="menuitem" tabindex="-1" data-mi1="${i}" data-k="mi1-${i}"${m[2] ? ` aria-haspopup="menu" aria-expanded="${S.sub}"` : ''}>${h(m[0])}${m[1] ? `<span class="k">${m[1]}</span>` : m[2] ? '<span class="k">▸</span>' : ''}</button>${m[2] && S.sub ? `<ul class="menu sub" role="menu" aria-label="More">${MORE1.map((s, j) => `<li role="none"><button class="mi" role="menuitem" tabindex="-1" data-ms1="${j}" data-k="ms1-${j}">${h(s[0])}</button></li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>` : '';
  const body = [...q(D.f1, 'qti-item-body')[0].children].map((p) => [p, p.getElementsByTagNameNS(NS, 'object')[0]]).map(([c, ob]) => ob
    ? `<div class="obj2 ${S.objSel ? 'sel' : ''}"><button type="button" class="otab2" data-objsel="1" data-k="f1-obj" aria-pressed="${S.objSel}">Embedded object (old) · ${h(ob.getAttribute('data'))}</button><p style="margin:0" class="muted">${h(ob.textContent.trim()) || '(nothing shown when it cannot be loaded)'}</p></div>`
    : `<p>${h(c.textContent.replace(/\s+/g, ' ').trim())}${c.getElementsByTagNameNS(NS, 'qti-text-entry-interaction').length ? ' <span class="muted">[answer box]</span>' : ''}</p>`).join('');
  const props = o && S.objSel ? `<h3>Embedded object (old)</h3>${objFields('p', readObj(o))}<button type="button" class="btn small danger" data-objdel="1" data-k="p-del">Remove object</button>` : '<p class="muted">Select an object to see its properties.</p>';
  return win('area-of-a-circle.xml', `<ul class="menubar" role="menubar" aria-label="Menu"><li role="none" style="position:relative"><button class="mtop" role="menuitem" aria-haspopup="menu" aria-expanded="${S.menu === 1}" data-k="m1" data-menu1="1">Insert</button>${menu}</li></ul>
    <div class="work"><main class="doc" aria-label="Item"><article class="page">${body}</article></main><aside class="side" aria-label="Properties"><div class="sidehead">Properties</div><div class="props2">${props}</div></aside></div>`) + xmlPanel('f1', o || q(D.f1, 'qti-item-body')[0], o ? 'the object' : 'the item body');
}
function readObj(o) { return { data: o.getAttribute('data') || '', type: o.getAttribute('type') || '', width: o.getAttribute('width') || '', height: o.getAttribute('height') || '', fallback: [...o.children].filter((c) => c.localName === 'p').map((c) => c.textContent).join(' '), params: [...o.children].filter((c) => c.localName === 'param').map((p) => ({ name: p.getAttribute('name'), value: p.getAttribute('value'), valuetype: p.getAttribute('valuetype'), type: p.getAttribute('type') || '' })) }; }
const FILES = { 'media/circle.ggb': 'application/vnd.geogebra.file', 'media/molecule.pdb': 'chemical/x-pdb' };
function objFields(pre, v, errs = {}) {
  const f = (k, label, help, extra = '') => `<div class="field"><label for="${pre}-${k}">${label}</label><input class="inp" id="${pre}-${k}" data-${pre}o="${k}" data-k="${pre}-${k}" value="${h(v[k])}"${errs[k] ? ` aria-invalid="true" aria-describedby="${pre}-${k}-e"` : help ? ` aria-describedby="${pre}-${k}-h"` : ''}${extra}>${errs[k] ? `<span class="err2" id="${pre}-${k}-e">${h(errs[k])}</span>` : help ? `<span class="help" id="${pre}-${k}-h">${help}</span>` : ''}</div>`;
  return `<div class="field"><label for="${pre}-data">File</label><select class="sel" id="${pre}-data" data-${pre}o="data" data-k="${pre}-data">${Object.keys(FILES).map((x) => `<option${v.data === x ? ' selected' : ''}>${x}</option>`).join('')}</select><span class="help">From the package (Media); <i>From disk…</i> copies a file in (step 10).</span></div>
    ${f('type', 'Type', 'Filled in from the file (MIME type).')}${f('width', 'Width', 'Pixels or a percentage, e.g. 400 or 100%.')}${f('height', 'Height', '')}
    ${f('fallback', 'If it cannot be shown', 'What students see when their player has no viewer for it.')}
    <h3 id="${pre}-ph">Parameters the viewer receives</h3>${paramRows(v.params, pre)}${errs.params ? `<p class="err2" id="${pre}-params-e">${h(errs.params)}</p>` : ''}`;
}
function objErrors(v) {
  const e = {};
  if (!mimeOk(v.type)) e.type = 'Write a type like application/vnd.geogebra.file.';
  if (v.width && !LEN.test(v.width)) e.width = 'A whole number, or a number with %.';
  if (v.height && !LEN.test(v.height)) e.height = 'A whole number, or a number with %.';
  v.params.forEach((p) => { p.bad = !p.name.trim(); });
  if (v.params.some((p) => p.bad)) e.params = 'Every parameter needs a name.';
  if (v.params.some((p) => p.valuetype === 'REF' && p.type && !mimeOk(p.type))) e.params = 'The type of a file parameter is a MIME type, like application/xml.';
  return e;
}
function writeObj(o, v) {
  const d = D.f1; o.setAttribute('data', v.data); o.setAttribute('type', v.type);
  for (const a of ['width', 'height']) v[a] ? o.setAttribute(a, v[a]) : o.removeAttribute(a);
  while (o.firstChild) o.removeChild(o.firstChild);
  for (const p of v.params) o.appendChild(mk(d, 'param', { name: p.name, value: p.value, valuetype: p.valuetype, type: p.valuetype === 'REF' ? p.type : undefined }));
  if (v.fallback.trim()) { const pe = mk(d, 'p'); pe.textContent = v.fallback.trim(); o.appendChild(pe); }
}
function openObjectDialog() {
  const v = { data: 'media/circle.ggb', type: FILES['media/circle.ggb'], width: '400', height: '300', fallback: 'Open circle.ggb in GeoGebra to see the figure.', params: [] };
  const draw = (errs = {}) => { $('#dlgbody').innerHTML = `<p class="help" id="dlgdesc" style="margin-top:0">An older way to embed content that a player shows with its own viewer. Prefer <i>Picture</i> or <i>Audio or video</i> when they fit: not every player shows embedded objects.</p>${objFields('d', v, errs)}`; };
  openDialog({ title: 'Embedded object (old)', desc: true, body: '', wide: true, buttons: [{ label: 'Insert', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }], v, draw,
    onAct(a) {
      if (a !== 'ok') return true;
      const errs = objErrors(v); if (Object.keys(errs).length) { draw(errs); ($('#dlgroot [aria-invalid="true"]') || $('#dlgroot .btn.primary')).focus(); say('Not inserted: ' + Object.values(errs)[0]); return false; }
      // object is inline content in the XSD (not a block of qti-item-body): like a picture in Word it sits in its own paragraph
      const o = mk(D.f1, 'object'); writeObj(o, v); const para = mk(D.f1, 'p'); para.appendChild(o);
      const body = q(D.f1, 'qti-item-body')[0]; body.insertBefore(para, body.children[1] || null);
      S.objSel = true; S.focusAfter = 'f1-obj'; S.done.p1 = v.params.length >= 2; say(`Embedded object inserted with ${v.params.length} parameter${v.params.length === 1 ? '' : 's'}`); return true;
    } });
}
function paramEdit(store, e, pre) {
  const t = e.target; const i = +t.dataset[pre + 'p']; const f = t.dataset.f;
  store.params[i][f] = t.value;
  return { i, f };
}

// =================================================================================================================
// 2 · Custom operator (step 4)
const condEl = () => q(D.f2, 'qti-response-if')[0].firstElementChild;
const readExpr = (el) => { const n = { q: el.localName.replace(/^qti-/, ''), a: {}, k: [] }; for (const a of el.attributes) if (!a.namespaceURI || a.namespaceURI === '') n.a[a.name] = a.value; if (n.q === 'base-value') n.text = el.textContent; else n.k = [...el.children].map(readExpr); return n; };
function writeExpr(d, n) { const e = mk(d, 'qti-' + n.q); for (const [k, v] of Object.entries(n.a || {})) if (v !== undefined && v !== '') e.setAttribute(k, v); if (n.q === 'base-value') e.textContent = n.text; else for (const c of n.k) e.appendChild(writeExpr(d, c)); return e; }
const extOf = (el) => [...el.attributes].filter((a) => a.namespaceURI && a.namespaceURI !== 'http://www.w3.org/2000/xmlns/').map((a) => ({ ns: a.namespaceURI, name: a.localName, value: a.value }));
function setCond(n, ext = []) {
  const old = condEl(); const el = writeExpr(D.f2, n);
  if (n.q === 'custom-operator') for (const x of ext) el.setAttributeNS(x.ns, 'ext:' + x.name, x.value);
  old.parentNode.replaceChild(el, old);
}
function f2() {
  const c = condEl(); const n = readExpr(c); const fx = S.f2.fx ?? printFormula(n); const ext = extOf(c);
  let warn = ''; try { const errs = []; checkExpr(n, { decl: () => ({ b: 'identifier', c: 'single' }) }, (i, m) => errs.push(m)); } catch { /* informative only */ }
  if (n.q === 'custom-operator' || JSON.stringify(n).includes('custom-operator')) warn = '<div class="notebox" role="note">Custom operator: the editor and the preview cannot run it. The preview treats its result as empty (NULL) and lists it under “Found when trying” (PREV-03); a player needs the operator’s own code.</div>';
  return win('capital-fuzzy.xml', `<div class="sheettabs" role="tablist" aria-label="Scoring"><button class="sheettab" role="tab" aria-selected="false" tabindex="-1">Points</button><button class="sheettab" role="tab" aria-selected="false" tabindex="-1">Variables</button><button class="sheettab" role="tab" aria-selected="true" tabindex="0" data-k="f2-tab">Rules</button></div>
    <div class="fbar" style="grid-template-columns: 120px auto minmax(0,1fr) auto"><span class="namebox">Row 1 · If</span><button type="button" class="btn small" data-fx="1" data-k="f2-fxbtn" title="Shift+F3">fx</button><input class="inp finput" id="f2-fx" data-k="f2-fx" aria-label="Formula of row 1" aria-describedby="f2-fxh" value="${h(fx)}" spellcheck="false"><span class="help" id="f2-fxh">Enter to apply · Shift+F3 Insert function</span></div>
    ${S.f2.err ? `<p class="err2" role="alert" style="margin:4px 10px">${h(S.f2.err)}</p>` : ''}
    <div style="padding:10px 12px"><table class="rulesgrid"><caption class="sr">Rules</caption><thead><tr><th scope="col" style="width:60px">Row</th><th scope="col">Formula</th><th scope="col">In words</th></tr></thead><tbody>
      <tr><td>1</td><td class="fxcell">IF ${h(printFormula(n))}${ext.length ? ` <span class="muted">(+${ext.length} extra setting${ext.length > 1 ? 's' : ''})</span>` : ''}</td><td>If ${h(sayExpr(n, { label: (x) => (x === 'RESPONSE' ? 'the answer' : x) }))}</td></tr>
      <tr><td>2</td><td class="fxcell">&nbsp;&nbsp;SCORE := 1</td><td>then the score becomes 1</td></tr></tbody></table>${warn}</div>`) + xmlPanel('f2', q(D.f2, 'qti-response-processing')[0], 'response processing');
}
function commitFx() {
  const src = $('#f2-fx').value; try { const n = parseFormula(src); const ext = n.q === 'custom-operator' && condEl().localName === 'qti-custom-operator' ? extOf(condEl()) : []; setCond(n, ext); S.f2.fx = null; S.f2.err = ''; say('Row 1 changed'); } catch (e) { S.f2.err = e.message || String(e); say('Not applied: ' + S.f2.err); }
  S.focusAfter = 'f2-fx'; render();
}
function openInsertFunction() {
  const st = { g: 'B', f: null };
  const draw = () => {
    const fns = FN.filter((f) => f.g === st.g); if (!fns.some((f) => f.f === st.f)) st.f = fns[0]?.f; const cur = FN.find((f) => f.f === st.f);
    $('#dlgbody').innerHTML = `<p class="help" id="dlgdesc" style="margin-top:0">Choose a function; the next step asks for its values.</p><div class="grp2"><div><label for="if-g" class="lbl">Group</label><select id="if-g" size="7" data-ifg="1" data-k="if-g">${GROUPS.map(([g, l]) => `<option value="${g}"${st.g === g ? ' selected' : ''}>${g}. ${l}</option>`).join('')}</select></div>
      <div><label for="if-f" class="lbl">Function</label><select id="if-f" size="7" data-iff="1" data-k="if-f" aria-describedby="if-info">${fns.map((f) => `<option value="${h(f.f)}"${st.f === f.f ? ' selected' : ''}>${h(f.label)} (${h(f.f)})</option>`).join('')}</select></div></div>
      <div class="fninfo" id="if-info" style="margin-top:8px">${cur ? `<b>${h(cur.label)}</b> · <code>qti-${h(cur.q)}</code><br>${h(cur.d)}<br><span class="muted">${h(cur.n)}</span>` : ''}</div>`;
  };
  openDialog({ title: 'Insert function', desc: true, body: '', wide: true, draw, st, buttons: [{ label: 'OK', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    onAct(a) { if (a !== 'ok') return true; const f = FN.find((x) => x.f === st.f); if (f?.f === 'CUSTOM') { S.next = () => openCustomArgs(); return true; } say(`${f.label}: in the full app Function arguments opens next (step 4)`); return true; } });
}
function openCustomArgs() {
  const c = condEl(); const cur = c.localName === 'qti-custom-operator' ? readExpr(c) : null;
  const v = { cls: cur?.a.class || '', def: cur?.a.definition || '', args: cur ? cur.k.map((k) => printFormula(k)) : ['RESPONSE', 'CORRECT(RESPONSE)'], ext: cur ? extOf(c) : [] };
  const draw = (errs = {}) => {
    $('#dlgbody').innerHTML = `<p class="help" id="dlgdesc" style="margin-top:0">A function of another tool or service. The editor keeps it exactly; it cannot run it, and neither can a player without the operator’s code.</p>
      <div class="field"><label for="ca-cls">Class</label><input class="inp" id="ca-cls" data-ca="cls" data-k="ca-cls" value="${h(v.cls)}" aria-describedby="${errs.cls ? 'ca-cls-e' : 'ca-cls-h'}"${errs.cls ? ' aria-invalid="true"' : ''}>${errs.cls ? `<span class="err2" id="ca-cls-e">${h(errs.cls)}</span>` : '<span class="help" id="ca-cls-h">The tool’s own name for it (letters, digits, - _ .). Optional.</span>'}</div>
      <div class="field"><label for="ca-def">Definition</label><input class="inp" id="ca-def" data-ca="def" data-k="ca-def" value="${h(v.def)}" aria-describedby="${errs.def ? 'ca-def-e' : 'ca-def-h'}"${errs.def ? ' aria-invalid="true"' : ''}>${errs.def ? `<span class="err2" id="ca-def-e">${h(errs.def)}</span>` : '<span class="help" id="ca-def-h">Address (URI) where the operator is described. Optional, recommended.</span>'}</div>
      <h3 style="font-size:var(--qe-fs-m);margin:8px 0 4px">Values it receives</h3>${v.args.map((x, i) => `<div class="field"><label for="ca-a${i}">Value ${i + 1}</label><span style="display:flex;gap:6px"><input class="inp" id="ca-a${i}" data-caa="${i}" data-k="ca-a${i}" value="${h(x)}" spellcheck="false"${errs['a' + i] ? ` aria-invalid="true" aria-describedby="ca-a${i}-e"` : ''}><button type="button" class="btn small" data-carm="${i}" data-k="ca-arm${i}" aria-label="Remove value ${i + 1}">×</button></span>${errs['a' + i] ? `<span class="err2" id="ca-a${i}-e">${h(errs['a' + i])}</span>` : ''}</div>`).join('')}
      <button type="button" class="btn small" data-caadd="1" data-k="ca-add">Add value</button>
      <h3 style="font-size:var(--qe-fs-m);margin:10px 0 4px">Extra settings (other namespace)</h3>
      <table class="prm"><caption class="sr">Extra settings</caption><thead><tr><th scope="col">Namespace</th><th scope="col">Name</th><th scope="col">Value</th><th scope="col"><span class="sr">Remove</span></th></tr></thead><tbody>${v.ext.map((x, i) => `<tr><td><input class="inp" data-cax="${i}" data-f="ns" data-k="ca-xn${i}" aria-label="Namespace of setting ${i + 1}" value="${h(x.ns)}"></td><td><input class="inp" data-cax="${i}" data-f="name" data-k="ca-xm${i}" aria-label="Name of setting ${i + 1}" value="${h(x.name)}"></td><td><input class="inp" data-cax="${i}" data-f="value" data-k="ca-xv${i}" aria-label="Value of setting ${i + 1}" value="${h(x.value)}"></td><td><button type="button" class="btn small" data-caxrm="${i}" data-k="ca-xr${i}" aria-label="Remove setting ${i + 1}">×</button></td></tr>`).join('')}</tbody></table>
      <button type="button" class="btn small" data-caxadd="1" data-k="ca-xadd">Add extra setting</button>${errs.ext ? `<p class="err2">${h(errs.ext)}</p>` : ''}`;
  };
  openDialog({ title: 'Function arguments: Custom operator', desc: true, body: '', wide: true, v, draw, buttons: [{ label: 'OK', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    onAct(a) {
      if (a !== 'ok') return true;
      const errs = {}; const kids2 = [];
      if (v.cls && !/^[A-Za-z_][\w.-]*$/.test(v.cls)) errs.cls = 'Start with a letter; then letters, digits, - _ or .';
      if (v.def && /\s/.test(v.def)) errs.def = 'An address has no spaces.';
      v.args.forEach((x, i) => { try { kids2.push(parseFormula(x)); } catch (e) { errs['a' + i] = e.message || String(e); } });
      if (v.ext.some((x) => !/^[a-z][\w+.-]*:\S+$/i.test(x.ns) || !/^[A-Za-z_][\w.-]*$/.test(x.name) || x.ns === NS)) errs.ext = 'An extra setting needs its own namespace (an address, not the QTI one) and a name.';
      if (Object.keys(errs).length) { draw(errs); ($('#dlgroot [aria-invalid="true"]') || $('#dlgroot .btn.primary')).focus(); say('Not applied: ' + Object.values(errs)[0]); return false; }
      setCond({ q: 'custom-operator', a: { class: v.cls, definition: v.def }, k: kids2 }, v.ext);
      S.f2.fx = null; S.f2.err = ''; S.focusAfter = 'f2-fx'; S.done.p2 = !!(v.cls && v.def && kids2.length);
      say('Custom operator in row 1'); return true;
    } });
}

// =================================================================================================================
// 3 · Custom interaction (step 3c, ADR 0047): made and edited through an XML source
const ciEl = () => q(D.f3, 'qti-custom-interaction')[0];
const DEPR = 'Deprecated in QTI 3; most players cannot show this. Use a portable custom interaction (PCI) instead.';
const BTYPES = ['identifier', 'boolean', 'integer', 'float', 'string', 'point', 'pair', 'directedPair', 'duration', 'file', 'uri'];
/** Parses the source as it would read inside the item: unprefixed elements are QTI elements. */
function parseSource(src) {
  const doc = new DOMParser().parseFromString(`<wrap xmlns="${NS}">${src}</wrap>`, 'application/xml');
  const err = doc.getElementsByTagName('parsererror')[0];
  if (err) { const m = /line (\d+)/i.exec(err.textContent); return { error: `Not well-formed XML${m ? ` (line ${m[1]})` : ''}: check that every tag is closed and every prefix is declared.` }; }
  return { nodes: [...doc.documentElement.childNodes] };
}
const srcOf = (el) => [...el.childNodes].map((n) => new XMLSerializer().serializeToString(n)).join('').replace(/ xmlns="http:\/\/www.imsglobal.org\/xsd\/imsqtiasi_v3p0"/g, '').trim();
function ciFields(pre, v, errs = {}) {
  return `<div class="field"><label for="${pre}-rid">Answer name</label><input class="inp" id="${pre}-rid" data-${pre}c="rid" data-k="${pre}-rid" value="${h(v.rid)}"${errs.rid ? ` aria-invalid="true" aria-describedby="${pre}-rid-e"` : ''}${pre === 'q' ? ' readonly' : ''}>${errs.rid ? `<span class="err2" id="${pre}-rid-e">${h(errs.rid)}</span>` : ''}</div>
    <div class="field"><label for="${pre}-card">The answer is</label><select class="sel" id="${pre}-card" data-${pre}c="card" data-k="${pre}-card">${[['single', 'one value'], ['multiple', 'a set of values'], ['ordered', 'an ordered list'], ['record', 'a record (several fields)']].map(([c, l]) => `<option value="${c}"${v.card === c ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field"><label for="${pre}-bt">Kind of value</label><select class="sel" id="${pre}-bt" data-${pre}c="bt" data-k="${pre}-bt"${v.card === 'record' ? ' disabled aria-describedby="' + pre + '-bt-h"' : ''}>${BTYPES.map((b) => `<option${v.bt === b ? ' selected' : ''}>${b}</option>`).join('')}</select>${v.card === 'record' ? `<span class="help" id="${pre}-bt-h">A record has no single kind of value.</span>` : ''}</div>
    <div class="field"><label for="${pre}-cls">Class</label><input class="inp" id="${pre}-cls" data-${pre}c="cls" data-k="${pre}-cls" value="${h(v.cls)}" aria-describedby="${pre}-cls-h"><span class="help" id="${pre}-cls-h">The delivery system’s own name for it. Optional.</span></div>
    <div><label for="${pre}-src" class="lbl">XML source</label><textarea class="src" id="${pre}-src" data-${pre}c="src" data-k="${pre}-src" spellcheck="false" aria-describedby="${errs.src ? pre + '-src-e' : pre + '-src-h'}"${errs.src ? ' aria-invalid="true"' : ''}>${h(v.src)}</textarea>${errs.src ? `<p class="err2" id="${pre}-src-e" style="margin:2px 0 6px">${h(errs.src)}</p>` : `<p class="help" id="${pre}-src-h" style="margin:2px 0 6px">Any namespace. Checked for well-formedness; the item is then checked against the QTI schema.</p>`}</div>
    <h3 style="font-size:var(--qe-fs-m);margin:8px 0 4px">Attributes from other tools</h3>
    <table class="prm"><caption class="sr">Attributes from other tools</caption><thead><tr><th scope="col">Namespace</th><th scope="col">Name</th><th scope="col">Value</th><th scope="col"><span class="sr">Remove</span></th></tr></thead><tbody>${v.ext.map((x, i) => `<tr><td><input class="inp" data-${pre}x="${i}" data-f="ns" data-k="${pre}-xn${i}" aria-label="Namespace of attribute ${i + 1}" value="${h(x.ns)}"></td><td><input class="inp" data-${pre}x="${i}" data-f="name" data-k="${pre}-xm${i}" aria-label="Name of attribute ${i + 1}" value="${h(x.name)}"></td><td><input class="inp" data-${pre}x="${i}" data-f="value" data-k="${pre}-xv${i}" aria-label="Value of attribute ${i + 1}" value="${h(x.value)}"></td><td><button type="button" class="btn small" data-${pre}xrm="${i}" data-k="${pre}-xr${i}" aria-label="Remove attribute ${i + 1}">×</button></td></tr>`).join('')}</tbody></table>
    <button type="button" class="btn small" data-${pre}xadd="1" data-k="${pre}-xadd">Add attribute</button>${errs.ext ? `<p class="err2">${h(errs.ext)}</p>` : ''}`;
}
function ciErrors(v, d = D.f3) {
  const e = {};
  if (!/^[A-Za-z_][\w.-]*$/.test(v.rid)) e.rid = 'Start with a letter; then letters, digits, - _ or .';
  else if (!ciEl() && [...d.documentElement.children].some((c) => c.getAttribute('identifier') === v.rid)) e.rid = `${v.rid} is already used in this item.`;
  const p = parseSource(v.src); if (p.error) e.src = p.error;
  if (v.ext.some((x) => !/^[a-z][\w+.-]*:\S+$/i.test(x.ns) || x.ns === NS || !/^[A-Za-z_][\w.-]*$/.test(x.name))) e.ext = 'An attribute from another tool needs its own namespace (an address, not the QTI one) and a name.';
  return e;
}
function writeCi(el, v) {
  const d = D.f3; el.setAttribute('response-identifier', v.rid); v.cls ? el.setAttribute('class', v.cls) : el.removeAttribute('class');
  for (const a of [...el.attributes]) if (a.namespaceURI && a.namespaceURI !== 'http://www.w3.org/2000/xmlns/') el.removeAttributeNode(a);
  v.ext.forEach((x, i) => el.setAttributeNS(x.ns, `${i ? "ext" + i : "ext"}:${x.name}`, x.value));
  while (el.firstChild) el.removeChild(el.firstChild);
  for (const n of parseSource(v.src).nodes) el.appendChild(d.importNode(n, true));
  let decl = [...d.documentElement.children].find((c) => c.localName === 'qti-response-declaration' && c.getAttribute('identifier') === v.rid);
  if (!decl) { decl = mk(d, 'qti-response-declaration', { identifier: v.rid }); d.documentElement.insertBefore(decl, d.documentElement.firstElementChild); d.documentElement.insertBefore(d.createTextNode('\n  '), decl.nextSibling); }
  decl.setAttribute('cardinality', v.card); v.card === 'record' ? decl.removeAttribute('base-type') : decl.setAttribute('base-type', v.bt);
}
const readCi = (el) => { const decl = [...D.f3.documentElement.children].find((c) => c.getAttribute('identifier') === el.getAttribute('response-identifier')); return { rid: el.getAttribute('response-identifier'), card: decl?.getAttribute('cardinality') || 'single', bt: decl?.getAttribute('base-type') || 'string', cls: el.getAttribute('class') || '', src: srcOf(el), ext: extOf(el) }; };
function f3() {
  const c = ciEl();
  const body = [...q(D.f3, 'qti-item-body')[0].children].map((el) => el.localName === 'qti-custom-interaction'
    ? `<div class="obj2 ${S.ciSel ? 'sel' : ''}"><button type="button" class="otab2" data-cisel="1" data-k="f3-ci" aria-pressed="${!!S.ciSel}">Custom interaction (deprecated)${el.getAttribute('class') ? ' · ' + h(el.getAttribute('class')) : ''}</button><p style="margin:0 0 6px" class="warn-t">${DEPR}</p><pre style="margin:0;font:12px/1.4 var(--qe-font-mono);white-space:pre-wrap" class="muted">${h(srcOf(el))}</pre></div>`
    : `<p>${h(el.textContent)}</p>`).join('');
  const menu = S.menu === 3 ? `<ul class="menu" role="menu" aria-label="Insert">${MENU1.map((m, i) => m === '-' ? '<li role="separator" class="msep"></li>' : `<li role="none" style="position:relative"><button class="mi" role="menuitem" tabindex="-1" data-mi3="${i}" data-k="mi3-${i}"${m[2] ? ` aria-haspopup="menu" aria-expanded="${S.sub}"` : ''}>${h(m[0])}${m[1] ? `<span class="k">${m[1]}</span>` : m[2] ? '<span class="k">▸</span>' : ''}</button>${m[2] && S.sub ? `<ul class="menu sub" role="menu" aria-label="More">${MORE3.map((s, j) => `<li role="none"><button class="mi" role="menuitem" tabindex="-1" data-ms3="${j}" data-k="ms3-${j}">${h(s[0])}</button></li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>` : '';
  const props = c && S.ciSel ? `<h3>Custom interaction (deprecated)</h3><p class="notebox" role="note" style="margin-top:0">${DEPR}</p>${ciFields('q', S.ciDraft || readCi(c), S.ciErr || {})}<div style="margin-top:8px;display:flex;gap:6px"><button type="button" class="btn small primary" data-ciapply="1" data-k="q-apply">Apply</button><button type="button" class="btn small danger" data-cidel="1" data-k="q-del">Remove</button></div>` : '<p class="muted">Select an object to see its properties.</p>';
  return win('draw-a-graph.xml', `<ul class="menubar" role="menubar" aria-label="Menu"><li role="none" style="position:relative"><button class="mtop" role="menuitem" aria-haspopup="menu" aria-expanded="${S.menu === 3}" data-k="m3" data-menu3="1">Insert</button>${menu}</li></ul>
    <div class="work"><main class="doc" aria-label="Item"><article class="page">${body}</article></main><aside class="side" aria-label="Properties"><div class="sidehead">Properties</div><div class="props2">${props}</div></aside></div>`) + xmlPanel('f3', c || q(D.f3, 'qti-item-body')[0], c ? 'the custom interaction' : 'the item body');
}
const MORE3 = [['Ruby text…'], ['Embedded object (old)…'], ['Custom interaction (deprecated)…', null, false, 'ci']];
function openCiDialog() {
  const v = { rid: 'RESPONSE', card: 'single', bt: 'string', cls: 'graphTool', src: '<geo:graph xmlns:geo="https://example.org/ns/geo" axis="xy" width="400">\n  <geo:line from="0,0" to="5,10"\n</geo:graph>', ext: [] };
  const draw = (errs = {}) => { $('#dlgbody').innerHTML = `<p class="help" id="dlgdesc" style="margin-top:0">${DEPR} Only the delivery system it was made for knows what the content means.</p>${ciFields('c', v, errs)}`; };
  openDialog({ title: 'Custom interaction (deprecated)', desc: true, body: '', wide: true, v, draw, buttons: [{ label: 'Insert', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    onAct(a) {
      if (a !== 'ok') return true;
      const errs = ciErrors(v); if (Object.keys(errs).length) { if (errs.src) S.sawCiError = true; draw(errs); ($('#dlgroot [aria-invalid="true"]') || $('#dlgroot .btn.primary')).focus(); say('Not inserted: ' + Object.values(errs)[0]); return false; }
      const el = mk(D.f3, 'qti-custom-interaction'); writeCi(el, v);
      const body = q(D.f3, 'qti-item-body')[0]; body.insertBefore(el, body.children[1] || null);
      S.ciSel = true; S.focusAfter = 'f3-ci'; S.done.p3 = S.sawCiError === true; say('Custom interaction inserted; the preview cannot show it (PREV-03)'); return true;
    } });
}

// =================================================================================================================
// 4 · Template file location (step 4)
const rpEl = () => q(D.f4, 'qti-response-processing')[0];
const PKG4 = () => S.f4.pkg || (S.f4.pkg = ['capital.xml', 'media/map.png']);
const LOCAL = 'rptemplates/match_correct.xml';
function f4() {
  const rp = rpEl(); const loc = rp.getAttribute('template-location') || ''; const inPkg = PKG4().includes(LOCAL);
  const mode = S.f4.other ? 'other' : !loc ? 'none' : loc === LOCAL ? 'local' : 'other';
  return win('capital.xml', `<div class="sheettabs" role="tablist" aria-label="Scoring"><button class="sheettab" role="tab" aria-selected="true" tabindex="0" data-k="f4-tab">Points</button><button class="sheettab" role="tab" aria-selected="false" tabindex="-1">Variables</button><button class="sheettab" role="tab" aria-selected="false" tabindex="-1">Rules</button></div>
    <div class="work"><main class="doc" aria-label="Points" style="padding:12px 16px">
      <div class="mode"><span class="txt"><b>Standard scoring</b> · Written as the 1EdTech template <i>match_correct</i></span></div>
      <table class="t" style="margin:10px 0"><caption class="sr">Points</caption><thead><tr><th scope="col">Question</th><th scope="col">Correct answer</th><th scope="col" class="n">Points</th></tr></thead><tbody><tr><td>What is the capital of the Netherlands?</td><td>Amsterdam</td><td class="n">1</td></tr></tbody></table>
      <button type="button" class="btn small" data-more4="1" data-k="f4-more" aria-expanded="${S.f4.more}" aria-controls="f4-morebox">More</button>
      <div id="f4-morebox"${S.f4.more ? '' : ' hidden'} style="margin-top:8px;max-width:620px">
        <div class="field"><label for="f4-loc">Template file location</label><select class="sel" id="f4-loc" data-loc="1" data-k="f4-loc" aria-describedby="f4-loch"><option value="none"${mode === 'none' ? ' selected' : ''}>None: players know the standard templates</option><option value="local"${mode === 'local' ? ' selected' : ''}>${LOCAL}${inPkg ? ' (in this package)' : ' (add a copy to the package)'}</option><option value="other"${mode === 'other' ? ' selected' : ''}>Another address…</option></select>
          <span class="help" id="f4-loch">For tools that work offline: where a copy of the template can be found (<code>template-location</code>). Players that know the template ignore it.</span></div>
        ${mode === 'other' ? `<div class="field"><label for="f4-other">Address</label><input class="inp" id="f4-other" data-locother="1" data-k="f4-other" value="${h(loc === LOCAL ? '' : loc)}" aria-describedby="${S.f4.err ? 'f4-err' : 'f4-oh'}"${S.f4.err ? ' aria-invalid="true"' : ''}>${S.f4.err ? `<span class="err2" id="f4-err">${h(S.f4.err)}</span>` : '<span class="help" id="f4-oh">Relative to this item, or a full address.</span>'}</div>` : ''}
        ${loc && !inPkg && mode === 'local' ? '<p class="notebox" role="note">The copy is added to the package on save, as a resource of type “response processing template”.</p>' : ''}
      </div>
    </main><aside class="side" aria-label="Package"><div class="sidehead">Package</div><div class="props2"><ul class="pkgmini">${PKG4().map((f) => `<li><span>${h(f)}</span><span class="muted">${f === LOCAL ? 'RP template' : f.endsWith('.xml') ? 'item' : 'media'}</span></li>`).join('')}</ul></div></aside></div>`) + xmlPanel('f4', rpEl(), 'response processing');
}
function setLoc(mode, other) {
  const rp = rpEl(); S.f4.err = '';
  if (mode === 'none') { rp.removeAttribute('template-location'); S.f4.other = false; say('No template file location'); }
  if (mode === 'local') { rp.setAttribute('template-location', LOCAL); S.f4.other = false; if (!PKG4().includes(LOCAL)) PKG4().push(LOCAL); S.done.p4 = true; say(`Template file location: ${LOCAL}; a copy of the template is in the package`); }
  if (mode === 'other') { S.f4.other = true; if (other !== undefined) { if (!other || /\s/.test(other)) { S.f4.err = other ? 'An address has no spaces.' : 'Fill in an address, or choose None.'; say('Not applied: ' + S.f4.err); } else { rp.setAttribute('template-location', other); say('Template file location: ' + other); } } }
}

// =================================================================================================================
// 5 · Loop on the media file (step 3c)
const iaEl = () => q(D.f5, 'qti-media-interaction')[0];
const mediaEl = () => q(D.f5, 'audio')[0];
function f5() {
  const ia = iaEl(); const m = mediaEl(); const iaLoop = ia.getAttribute('loop') === 'true'; const fileLoop = !!m.getAttribute('loop') && m.getAttribute('loop') !== 'false';
  const max = +(ia.getAttribute('max-plays') || 0);
  const note = fileLoop && !iaLoop ? `<div class="notebox" role="note" id="f5-note">The question says it <b>stops</b> at the end. Players that follow the question ignore the file’s own loop, so students may hear it once or on repeat depending on the player.<br><button type="button" class="btn small" data-iaon="1" data-k="f5-fix" style="margin-top:6px">Let the question start again too</button></div>`
    : fileLoop ? `<p class="help" id="f5-note">Same as the question: at the end it starts again${max ? ` (still at most ${max} plays)` : ''}.</p>` : '';
  return win('listening.xml', `<div class="work"><main class="doc" aria-label="Item"><article class="page"><div class="obj2"><span class="otab2">Audio or video · listen</span><p style="margin:0 0 .4em">Listen to the fragment. You may play it twice.</p><p style="margin:0" class="muted">[audio: media/fragment.mp3]</p></div>
      <p class="sentence">It starts <select class="sel" data-auto="1" data-k="f5-auto" aria-label="When it starts"><option value="false"${ia.getAttribute('autostart') === 'false' ? ' selected' : ''}>when they press play</option><option value="true"${ia.getAttribute('autostart') === 'true' ? ' selected' : ''}>by itself</option></select>, they may play it at most <select class="sel" data-max="1" data-k="f5-max" aria-label="At most how many times"><option value="0"${!max ? ' selected' : ''}>as often as they like</option>${[1, 2, 3].map((n) => `<option value="${n}"${max === n ? ' selected' : ''}>${n} time${n > 1 ? 's' : ''}</option>`).join('')}</select>, and at the end it <select class="sel" data-ialoop="1" data-k="f5-ialoop" aria-label="At the end it"><option value="false"${iaLoop ? '' : ' selected'}>stops</option><option value="true"${iaLoop ? ' selected' : ''}>starts again</option></select>.</p></article></main>
    <aside class="side" aria-label="Properties"><div class="sidehead">Properties</div><div class="props2"><h3>Look</h3>
      <label class="chk" style="display:flex"><input type="checkbox" data-ctl="1" data-k="f5-ctl"${m.getAttribute('controls') ? ' checked' : ''}>Show play, pause and volume</label>
      <label class="chk" style="display:flex"><input type="checkbox" data-fileloop="1" data-k="f5-fileloop" aria-describedby="f5-flh${note ? ' f5-note' : ''}"${fileLoop ? ' checked' : ''}>Loop the file itself</label>
      <p class="help" id="f5-flh" style="margin:0 0 4px 22px">Written on the audio element (<code>loop</code>). The question’s own setting above is what players are meant to follow.</p>${note}</div></aside></div>`) + xmlPanel('f5', iaEl(), 'the media question');
}

// ---- dialogs (one at a time; the page behind is inert) --------------------------------------------------------------
function openDialog(d) {
  S.dlg = d; d.ret = document.activeElement?.dataset?.k;
  $('#dlgroot').innerHTML = `<div class="scrim"><div class="dlg ${d.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="dlgtitle"${d.desc ? ' aria-describedby="dlgdesc"' : ''}><h2 id="dlgtitle">${h(d.title)}</h2><div class="dlgbody" id="dlgbody">${d.body}</div><div class="dlgbtns">${d.buttons.map((b) => `<button type="button" class="btn ${b.primary ? 'primary' : ''}" data-dact="${b.act}">${h(b.label)}</button>`).join('')}</div></div></div>`;
  $('#app').inert = true; d.draw?.();
  ($('#dlgroot .dlgbody input, #dlgroot .dlgbody select') || $('#dlgroot .btn.primary')).focus();
}
function closeDialog() { const d = S.dlg; S.dlg = null; $('#dlgroot').innerHTML = ''; $('#app').inert = false; S.focusAfter = S.focusAfter || d.ret; render(); if (S.next) { const n = S.next; S.next = null; n(); } }
function dlgAct(a) { const d = S.dlg; if (!d) return; if (d.onAct(a) !== false) closeDialog(); }
function redrawDlg(focusK) { S.dlg.draw(); const el = focusK && $(`#dlgroot [data-k="${focusK}"]`); (el || $('#dlgroot .btn.primary')).focus(); }

// ---- events -----------------------------------------------------------------------------------------------------------
function openMenu1(n = 1) { S.menu = n; S.sub = false; render(); $(`[data-k="mi${n}-0"]`).focus(); }
function closeMenu1(refocus = true) { const n = S.menu || 1; S.menu = null; S.sub = false; S.focusAfter = refocus ? 'm' + n : null; render(); }
function menuItem1(i) { if (MENU1[i][2]) { S.sub = true; render(); $(`[data-k="ms${S.menu}-0"]`).focus(); return; } closeMenu1(); say(`${MENU1[i][0]} is not part of this fragment`); }
function subItem3(j) { closeMenu1(false); if (MORE3[j][3] === 'ci') openCiDialog(); else { S.focusAfter = 'm3'; render(); say(`${MORE3[j][0]} is not part of this fragment`); } }
function subItem1(j) { closeMenu1(false); if (MORE1[j][3] === 'object') { S.focusAfter = null; openObjectDialog(); } else { S.focusAfter = 'm1'; render(); say(`${MORE1[j][0]} is not part of this fragment`); } }
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, [data-objsel]'); if (!t) { if (S.menu && !e.target.closest('.menubar')) closeMenu1(false); return; }
  const d = t.dataset;
  if (d.dact) return dlgAct(d.dact);
  if (S.dlg) {
    const v = S.dlg.v;
    if (d.dadd) { v.params.push({ name: '', value: '', valuetype: 'DATA', type: '' }); return redrawDlg(`d-pn-${v.params.length - 1}`); }
    if (d.drm !== undefined) { v.params.splice(+d.drm, 1); return redrawDlg('d-padd'); }
    if (d.caadd) { v.args.push(''); return redrawDlg(`ca-a${v.args.length - 1}`); }
    if (d.carm !== undefined) { v.args.splice(+d.carm, 1); return redrawDlg('ca-add'); }
    if (d.caxadd) { v.ext.push({ ns: 'https://example.org/ns/fuzzy', name: '', value: '' }); return redrawDlg(`ca-xm${v.ext.length - 1}`); }
    if (d.caxrm !== undefined) { v.ext.splice(+d.caxrm, 1); return redrawDlg('ca-xadd'); }
    if (d.cxadd) { v.ext.push({ ns: 'https://example.org/ns/geo', name: '', value: '' }); return redrawDlg(`c-xm${v.ext.length - 1}`); }
    if (d.cxrm !== undefined) { v.ext.splice(+d.cxrm, 1); return redrawDlg('c-xadd'); }
    return;
  }
  if (d.menu1) { if (S.menu) closeMenu1(); else openMenu1(1); return; }
  if (d.menu3) { if (S.menu) closeMenu1(); else openMenu1(3); return; }
  if (d.mi1 !== undefined) return menuItem1(+d.mi1);
  if (d.mi3 !== undefined) return menuItem1(+d.mi3);
  if (d.ms1 !== undefined) return subItem1(+d.ms1);
  if (d.ms3 !== undefined) return subItem3(+d.ms3);
  if (d.cisel) { S.ciSel = !S.ciSel; S.ciDraft = null; S.ciErr = null; S.focusAfter = 'f3-ci'; render(); return; }
  if (d.qxadd) { const v = (S.ciDraft = S.ciDraft || readCi(ciEl())); v.ext.push({ ns: 'https://example.org/ns/geo', name: '', value: '' }); S.focusAfter = `q-xm${v.ext.length - 1}`; render(); return; }
  if (d.qxrm !== undefined) { const v = (S.ciDraft = S.ciDraft || readCi(ciEl())); v.ext.splice(+d.qxrm, 1); S.focusAfter = 'q-xadd'; render(); return; }
  if (d.ciapply) { const v = S.ciDraft || readCi(ciEl()); const errs = ciErrors(v); if (Object.keys(errs).length) { S.ciErr = errs; S.focusAfter = $('#f3 [data-k^="q-"]') && Object.keys(errs)[0] === 'src' ? 'q-src' : 'q-apply'; render(); say('Not applied: ' + Object.values(errs)[0]); return; } writeCi(ciEl(), v); S.ciDraft = null; S.ciErr = null; S.focusAfter = 'q-apply'; render(); say('Custom interaction changed'); return; }
  if (d.cidel) { const el = ciEl(); const rid = el.getAttribute('response-identifier'); el.remove(); [...D.f3.documentElement.children].find((c) => c.getAttribute('identifier') === rid)?.remove(); S.ciSel = false; S.focusAfter = 'm3'; render(); say('Custom interaction and its answer variable removed'); return; }
  if (d.objsel) { S.objSel = !S.objSel; S.focusAfter = 'f1-obj'; render(); say(S.objSel ? 'Embedded object selected; properties on the right' : 'Not selected'); return; }
  if (d.padd) { const o = objEl(); const v = readObj(o); v.params.push({ name: 'param' + (v.params.length + 1), value: '', valuetype: 'DATA', type: '' }); writeObj(o, v); S.focusAfter = `p-pn-${v.params.length - 1}`; render(); say('Parameter added'); return; }
  if (d.prm !== undefined) { const o = objEl(); const v = readObj(o); v.params.splice(+d.prm, 1); writeObj(o, v); S.focusAfter = 'p-padd'; render(); say('Parameter removed'); return; }
  if (d.objdel) { const o = objEl(); const para = o.parentNode; o.remove(); if (!para.textContent.trim() && !para.children.length) para.remove(); S.objSel = false; S.focusAfter = 'm1'; render(); say('Embedded object removed'); return; }
  if (d.fx) return openInsertFunction();
  if (d.more4) { S.f4.more = !S.f4.more; S.focusAfter = S.f4.more ? 'f4-loc' : 'f4-more'; render(); return; }
  if (d.iaon) { iaEl().setAttribute('loop', 'true'); S.focusAfter = 'f5-ialoop'; render(); say('The question starts again at the end too'); return; }
});
document.addEventListener('input', (e) => {
  const t = e.target; const d = t.dataset;
  if (S.dlg) {
    const v = S.dlg.v;
    if (d.do) { v[d.do] = t.value; if (d.do === 'data') { v.type = FILES[t.value]; redrawDlg('d-data'); } return; }
    if (d.dp !== undefined) { const { f } = paramEdit(v, e, 'd'); if (f === 'valuetype') redrawDlg(t.dataset.k); return; }
    if (d.ca) { v[d.ca] = t.value; return; }
    if (d.caa !== undefined) { v.args[+d.caa] = t.value; return; }
    if (d.cax !== undefined) { v.ext[+d.cax][d.f] = t.value; return; }
    if (d.cc) { v[d.cc] = t.value; if (d.cc === 'card') redrawDlg('c-card'); return; }
    if (d.cx !== undefined) { v.ext[+d.cx][d.f] = t.value; return; }
    if (d.ifg) { S.dlg.st.g = t.value; S.dlg.st.f = null; S.dlg.draw(); $('#if-g').focus(); return; }
    if (d.iff) { S.dlg.st.f = t.value; S.dlg.draw(); $('#if-f').focus(); return; }
    return;
  }
  if (t.id === 'f2-fx') { S.f2.fx = t.value; return; }
  if (d.qc || d.qx !== undefined) { const v = (S.ciDraft = S.ciDraft || readCi(ciEl())); if (d.qc) v[d.qc] = t.value; else v.ext[+d.qx][d.f] = t.value; if (d.qc === 'card') { S.focusAfter = 'q-card'; render(); } return; }
});
document.addEventListener('change', (e) => {
  const t = e.target; const d = t.dataset; if (S.dlg) return;
  if (d.po || d.pp !== undefined) {
    const o = objEl(); const v = readObj(o);
    if (d.po) { v[d.po] = t.value; if (d.po === 'data') v.type = FILES[t.value]; }
    else v.params[+d.pp][d.f] = t.value;
    const errs = objErrors(v); if (Object.keys(errs).length) { say('Not changed: ' + Object.values(errs)[0]); S.focusAfter = t.dataset.k; render(); return; }
    writeObj(o, v); S.focusAfter = t.dataset.k; render(); say('Changed'); return;
  }
  if (d.loc) { setLoc(t.value); S.focusAfter = t.value === 'other' ? 'f4-other' : 'f4-loc'; render(); return; }
  if (d.locother) { setLoc('other', t.value.trim()); S.focusAfter = 'f4-other'; render(); return; }
  if (d.auto) { iaEl().setAttribute('autostart', t.value); S.focusAfter = 'f5-auto'; render(); return; }
  if (d.max) { iaEl().setAttribute('max-plays', t.value); S.focusAfter = 'f5-max'; render(); return; }
  if (d.ialoop) { t.value === 'true' ? iaEl().setAttribute('loop', 'true') : iaEl().setAttribute('loop', 'false'); S.focusAfter = 'f5-ialoop'; render(); say(t.value === 'true' ? 'At the end it starts again' : 'At the end it stops'); return; }
  if (d.ctl) { t.checked ? mediaEl().setAttribute('controls', 'controls') : mediaEl().removeAttribute('controls'); S.focusAfter = 'f5-ctl'; render(); return; }
  if (d.fileloop) {
    t.checked ? mediaEl().setAttribute('loop', 'loop') : mediaEl().removeAttribute('loop');
    const conflict = t.checked && iaEl().getAttribute('loop') !== 'true'; if (conflict) S.done.p5 = true;
    S.focusAfter = 'f5-fileloop'; render(); say(conflict ? 'The file loops. Note: the question says it stops at the end; players that follow the question ignore the file’s loop.' : t.checked ? 'The file loops, like the question' : 'The file does not loop'); return;
  }
});
document.addEventListener('keydown', (e) => {
  const t = e.target; const k = e.key;
  if (S.dlg) {
    if (k === 'Escape') { e.preventDefault(); return dlgAct('cancel'); }
    if (k === 'Tab') { const f = $$('#dlgroot button, #dlgroot input:not([disabled]), #dlgroot select').filter((x) => x.offsetParent); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } return; }
    if (k === 'Enter' && t.tagName !== 'BUTTON' && t.tagName !== 'TEXTAREA' && !t.matches('select[size]')) { e.preventDefault(); return dlgAct('ok'); }
    if (k === 'Enter' && t.matches('select[size]')) { e.preventDefault(); return dlgAct('ok'); }
    return;
  }
  if (k === 'F10' || (k === 'Alt' && !e.repeat)) { e.preventDefault(); $(t.closest('.frag')?.querySelector('.mtop') ? `[data-k="${t.closest('.frag').querySelector('.mtop').dataset.k}"]` : '[data-k="m1"]').focus(); return; }
  if (t.closest('.menubar')) {
    const n = t.dataset.menu1 ? 1 : t.dataset.menu3 ? 3 : S.menu;
    if ((t.dataset.menu1 || t.dataset.menu3) && (k === 'ArrowDown' || k === 'Enter' || k === ' ')) { e.preventDefault(); return openMenu1(n); }
    const mi = t.dataset['mi' + n]; const ms = t.dataset['ms' + n];
    if (mi !== undefined) { const items = $$(`[data-mi${n}]`); const i = items.indexOf(t);
      if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); items[(i + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); }
      else if (k === 'ArrowRight' && MENU1[+mi][2]) { e.preventDefault(); menuItem1(+mi); }
      else if (k === 'Escape') { e.preventDefault(); closeMenu1(); } }
    if (ms !== undefined) { const items = $$(`[data-ms${n}]`); const i = items.indexOf(t);
      if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); items[(i + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); }
      else if (k === 'ArrowLeft' || k === 'Escape') { e.preventDefault(); S.sub = false; render(); $(`[data-mi${n}="4"]`).focus(); } }
    return;
  }
  if (t.id === 'f2-fx') { if (k === 'F3' && e.shiftKey) { e.preventDefault(); return openInsertFunction(); } if (k === 'Enter') { e.preventDefault(); return commitFx(); } if (k === 'Escape') { e.preventDefault(); S.f2.fx = null; S.f2.err = ''; S.focusAfter = 'f2-fx'; render(); } }
});

render();
window.qte = { S, xml: (k) => xmlOf(k) };
