// ===== Step 7, variant A: "Review, as in Word" =====================================================================
// The model is the item's XML DOM itself: every change is a small DOM edit (catalog, data-ssml, suppress-tts, alt,
// companion materials), so whatever the editor does not know is kept. The page is rendered from it 1:1 (every XML
// element and text node has exactly one rendered node), which is how a text selection maps back to the XML.
const SAMPLE = /*SAMPLE*/null;
const PKG = /*PKG*/null; // files in the package (for qti-file-href, CAT-03)
const QTI = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0', MML = 'http://www.w3.org/1998/Math/MathML', SSMLNS = 'http://www.w3.org/2001/10/synthesis', XMLNS = 'http://www.w3.org/XML/1998/namespace';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ic = (d) => `<svg class="i" viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { x: ic('M4 4l8 8 M12 4l-8 8'), play: ic('M5 3l8 5-8 5z'), stop: ic('M4 4h8v8H4z'), alt: ic('M2.5 4h11v8h-11z M5 7h6 M5 9.5h4'), book: ic('M3 3h5v10H3z M8 3h5v10H8z'), say: ic('M3 6h2.5l3-2.5v9L5.5 10H3z M11 5.5c1 1.4 1 3.6 0 5'), mute: ic('M3 6h2.5l3-2.5v9L5.5 10H3z M11 6l3 4 M14 6l-3 4'), check: ic('M3 8.5l3 3 7-7'), eye: ic('M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z M8 6.3a1.7 1.7 0 110 3.4 1.7 1.7 0 010-3.4z'), calc: ic('M4 2h8v12H4z M6 4.5h4 M6 8h1 M9 8h1 M6 10.5h1 M9 10.5h1'), globe: ic('M8 2a6 6 0 100 12A6 6 0 008 2z M2 8h12 M8 2c2 2 2 10 0 12 M8 2c-2 2-2 10 0 12'), pic: ic('M2.5 3.5h11v9h-11z M2.5 10l3-3 3 3 2-2 3 3') };

// The 15 supports of a card (impl appendix A) in plain words, and what kind of content they take.
const SUPPORTS = [
  ['sign-language', 'Sign language video', 'A video of this content in sign language', 'file', 'video'],
  ['spoken', 'Text to read aloud', 'What read-aloud says instead of the visible text', 'html'],
  ['simplified-language-portions', 'Simplified text', 'The same content in easier words', 'html'],
  ['additional-directions', 'Extra instructions', 'More explanation of what to do', 'html'],
  ['keyboard-directions', 'Keyboard instructions', 'How to answer with the keyboard', 'html'],
  ['linguistic-guidance', 'Language help', 'Help with the language of the question', 'html'],
  ['long-description', 'Long description', 'A full description of a picture or chart', 'html'],
  ['transcript', 'Transcript', 'The text of audio or video', 'html'],
  ['audio-description', 'Audio description', 'A spoken description of what is seen', 'file', 'audio'],
  ['braille', 'Braille', 'Text prepared for a braille display', 'html'],
  ['tactile', 'Tactile graphic', 'A picture to feel (file for a tactile printer)', 'file', ''],
  ['simplified-graphics', 'Simplified picture', 'A clearer version of a picture', 'file', 'image'],
  ['high-contrast', 'High-contrast version', 'A version with strong contrast', 'file', 'image'],
  ['glossary-on-screen', 'Glossary meaning', 'What a word means', 'html'],
  ['keyword-translation', 'Word translation', 'A word in other languages', 'langs'],
];
const SUP = Object.fromEntries(SUPPORTS.map((s) => [s[0], s]));
const supLabel = (k) => SUP[k]?.[1] || (k.startsWith('ext:') ? `Other: ${k.slice(4)}` : k);
const LANGS = [['nl', 'Dutch'], ['de', 'German'], ['fr', 'French'], ['ar', 'Arabic'], ['tr', 'Turkish'], ['pl', 'Polish'], ['uk', 'Ukrainian'], ['en', 'English']];
const langName = (c) => LANGS.find((l) => l[0] === c)?.[1] || c;
const MIME = { webm: 'video/webm', mp4: 'video/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', svg: 'image/svg+xml', png: 'image/png', pdf: 'application/pdf', brf: 'text/plain' };
const mimeOf = (f) => MIME[f.split('.').pop()] || 'application/octet-stream';

const S = { doc: null, cur: null, sel: null, pane: 'props', ptab: 'a11y', preview: false, profile: new Set(), plang: 'nl', undo: [], redo: [], filter: 'all', menu: null, dlg: null, toast: '', seen: {}, focusAfter: null, reading: null, probIdx: -1 };
const body = () => S.doc.documentElement.getElementsByTagNameNS(QTI, 'qti-item-body')[0];
const q = (el, name) => [...el.children].find((c) => c.localName === name);
const qall = (el, name) => [...el.getElementsByTagNameNS(QTI, name)];

// ---- undo, messages, render with focus kept (data-k) -----------------------------------------------------------------
function change(fn, msg) { S.undo.push(xmlString()); S.redo = []; fn(); if (msg) say(msg); later(); }
function undo() { const x = S.undo.pop(); if (!x) return say('Nothing to undo'); S.redo.push(xmlString()); load(x); say('Undone'); render(); }
function say(m) { S.toast = m; const l = $('#live'); if (l) { l.textContent = ''; setTimeout(() => { l.textContent = m; }, 30); } }
let queued = false;
function later() { if (!queued) { queued = true; setTimeout(() => { queued = false; render(); }, 0); } }
function render() {
  const a = document.activeElement; const k = a?.dataset?.k;
  renderAll();
  const want = S.focusAfter || k; S.focusAfter = null;
  let el = want && document.querySelector(`[data-k="${CSS.escape(want)}"]`);
  if (!el && (a === document.body || !document.contains(a))) el = $('#docbody [tabindex="0"], #docbody button, #side select, #side button');
  if (el && document.activeElement !== el) el.focus();
  checkPaths();
}
const xmlString = () => new XMLSerializer().serializeToString(S.doc);
function load(x) { S.doc = new DOMParser().parseFromString(x, 'application/xml'); S.cur = null; S.sel = null; }

// ---- XML helpers: catalog, cards, wrapping a text range --------------------------------------------------------------
function catalogInfo(create) {
  const root = S.doc.documentElement; let ci = q(root, 'qti-catalog-info');
  if (!ci && create) { ci = S.doc.createElementNS(QTI, 'qti-catalog-info'); const after = q(root, 'qti-item-body'); root.insertBefore(ci, after.nextSibling); root.insertBefore(S.doc.createTextNode('\n  '), ci); }
  return ci;
}
const catalogById = (id) => qall(S.doc, 'qti-catalog').find((c) => c.getAttribute('id') === id);
function catalogFor(el, create, idHint) {
  const ref = el.getAttribute('data-catalog-idref'); let cat = ref && catalogById(ref);
  if (!cat && create) {
    let id = idHint || (el.getAttribute('id') ? `cat-${el.getAttribute('id')}` : 'cat-1'); let n = 1; while (catalogById(id) || S.doc.querySelector(`[id="${id}"]`)) id = (idHint || 'cat') + '-' + ++n;
    cat = S.doc.createElementNS(QTI, 'qti-catalog'); cat.setAttribute('id', id); catalogInfo(true).appendChild(cat); el.setAttribute('data-catalog-idref', id);
  }
  return cat;
}
const cardOf = (cat, sup) => cat && [...cat.children].find((c) => c.localName === 'qti-card' && c.getAttribute('support') === sup);
function setCard(cat, sup, fill) {
  let card = cardOf(cat, sup);
  if (!card) { card = S.doc.createElementNS(QTI, 'qti-card'); card.setAttribute('support', sup); cat.appendChild(card); }
  while (card.firstChild) card.removeChild(card.firstChild);
  fill(card); return card;
}
const el = (name, attrs = {}, kids = []) => { const e = S.doc.createElementNS(QTI, name); for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== '') (k === 'xml:lang' ? e.setAttributeNS(XMLNS, 'xml:lang', v) : e.setAttribute(k, v)); for (const c of kids) e.appendChild(typeof c === 'string' ? S.doc.createTextNode(c) : c); return e; };
const htmlContent = (text) => el('qti-html-content', {}, text.split(/\n{2,}/).filter((t) => t.trim()).map((t) => el('p', {}, [t.trim()])));
function removeCard(cat, sup) {
  const c = cardOf(cat, sup); if (c) cat.removeChild(c);
  if (![...cat.children].length) { for (const e of S.doc.querySelectorAll(`[data-catalog-idref="${cat.getAttribute('id')}"]`)) e.removeAttribute('data-catalog-idref'); const ci = cat.parentNode; ci.removeChild(cat); if (![...ci.children].length) ci.parentNode.removeChild(ci); }
}
/** Wraps [start, end) of an XML text node in a new span; returns the span. */
function wrapText(tn, start, end, attrs) {
  const mid = tn.splitText(start); mid.splitText(end - start);
  const span = el('span', attrs); mid.parentNode.insertBefore(span, mid); span.appendChild(mid); return span;
}
/** The element that holds exactly this selection (an existing span), or a new span around it. */
function spanForSelection(sel, attrs) {
  const p = sel.node.parentNode;
  if (p.localName === 'span' && p.childNodes.length === 1 && sel.start === 0 && sel.end === sel.node.length) { for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v); return p; }
  return wrapText(sel.node, sel.start, sel.end, attrs);
}
function plainOf(x) { return (x.textContent || '').replace(/\s+/g, ' ').trim(); }
function describe(x) {
  if (!x) return '';
  const n = x.localName;
  if (n === 'img') return `Picture ${x.getAttribute('alt') ? '“' + x.getAttribute('alt').slice(0, 40) + '…”' : '(' + (x.getAttribute('src') || '').split('/').pop() + ')'}`;
  if (n === 'math') return 'Formula';
  if (n === 'span' && q(x, 'math')) return 'Formula';
  if (n === 'p') return `Paragraph ${blockNo(x)}`;
  if (n === 'h2') return 'Heading';
  if (n === 'qti-choice-interaction') return 'Question (choice)';
  if (n === 'span') return `“${plainOf(x).slice(0, 30)}”`;
  return n;
}
function blockNo(x) { const b = blocks().filter((y) => y.localName === 'p'); return b.indexOf(x) + 1; }
const blocks = () => [...body().children];
const blockOf = (x) => { let b = x; while (b && b.parentNode !== body()) b = b.parentNode; return b; };

// ---- what read-aloud will say (spoken text model: suppress-tts, data-ssml, SSML elements, alt) --------------------------
function parseSsml(v) { try { const o = JSON.parse(v); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; } }
const SSML_KEYS = { break: ['strength', 'time'], phoneme: ['ph', 'alphabet', 'type'], prosody: ['rate'], 'say-as': ['interpret-as'], sub: ['alias'] };
function ssmlProblem(v) {
  const o = parseSsml(v); if (!o) return 'is not valid JSON';
  for (const [k, val] of Object.entries(o)) { if (!SSML_KEYS[k]) return `has an unknown part “${k}”`; if (typeof val !== 'object') return `“${k}” must be an object`; for (const f of Object.keys(val)) if (!SSML_KEYS[k].includes(f)) return `“${k}” has an unknown field “${f}”`; }
  if (o.sub && !o.sub.alias) return 'sub needs an alias';
  if (o['say-as'] && !['cardinal', 'characters', 'date', 'ordinal', 'telephone', 'time'].includes(o['say-as']['interpret-as'])) return 'say-as needs interpret-as';
  if (o.phoneme && (!o.phoneme.ph || (o.phoneme.alphabet && !['ipa', 'x-sampa'].includes(o.phoneme.alphabet)))) return 'phoneme needs ph (and alphabet ipa or x-sampa)';
  return '';
}
const ORD = (n) => { const s = ['th', 'st', 'nd', 'rd']; const v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
/** Turns data-ssml into what a voice should say; notes what a browser voice cannot do. */
function applySsml(text, o) {
  let t = text; const notes = [];
  if (o.sub) { t = o.sub.alias; notes.push(`said as “${o.sub.alias}”`); }
  const sa = o['say-as']?.['interpret-as'];
  if (sa === 'characters') { t = [...t.replace(/\s+/g, '')].join(' '); notes.push('letter by letter'); }
  else if (sa === 'ordinal' && /^\d+$/.test(t)) { t = ORD(+t); notes.push('as an ordinal'); }
  else if (sa) notes.push(`as a ${sa}`);
  if (o.phoneme) notes.push(`sounds like /${o.phoneme.ph}/ (${o.phoneme.alphabet || 'ipa'}; the player's voice does this)`);
  if (o.prosody) notes.push(`speed ${o.prosody.rate}`);
  if (o.break) notes.push(`pause ${o.break.time || o.break.strength || 'medium'}`);
  return { text: t, note: notes.join(', ') };
}
function mathSpeech(m) {
  const w = (n) => { if (n.nodeType === 3) return n.data.trim(); const l = n.localName; const k = [...n.childNodes].map(w).filter(Boolean); if (l === 'mfrac') return `${k[0]} over ${k[1]}`; if (l === 'msup') return `${k[0]} to the power ${k[1]}`; if (l === 'msqrt') return `the square root of ${k.join(' ')}`; if (l === 'mo') return { '=': 'equals', '+': 'plus', '-': 'minus', '−': 'minus', '×': 'times', '/': 'divided by' }[n.textContent.trim()] || n.textContent.trim(); return k.join(' '); };
  return m.getAttribute('alttext') || w(m);
}
/** Segments of spoken text for an XML subtree: { text, x (element), skip, note }. mode: 'computer-read-aloud' | 'screen-reader'. */
function speech(x, mode = 'computer-read-aloud', out = []) {
  const push = (s) => out.push(s);
  const walk = (n, skipped) => {
    if (n.nodeType === 3) { const t = n.data.replace(/\s+/g, ' '); if (t.trim()) push({ text: t, x: n.parentNode, skip: skipped }); return; }
    if (n.nodeType !== 1) return;
    const sup = n.getAttribute?.('data-qti-suppress-tts');
    if (sup && (sup === 'all' || sup === mode)) { push({ text: plainOf(n) || describe(n), x: n, skip: `not read aloud (${sup})` }); return; }
    if (n.localName === 'img') { const alt = n.getAttribute('alt'); if (!alt) push({ text: describe(n), x: n, skip: n.getAttribute('data-qte-needs-description') ? 'not described yet' : 'decorative, not read' }); else push({ text: `Picture: ${alt}`, x: n }); return; }
    if (n.namespaceURI === MML && n.localName === 'math') { push({ text: mathSpeech(n), x: n, note: 'formula' }); return; }
    if (n.namespaceURI === SSMLNS) { if (n.localName === 'sub') { push({ text: n.getAttribute('alias'), x: n, note: `SSML sub: written “${plainOf(n)}”` }); return; } if (n.localName === 'say-as' && n.getAttribute('interpret-as') === 'characters') { push({ text: [...plainOf(n)].join(' '), x: n, note: 'SSML say-as: letter by letter' }); return; } }
    const ds = n.getAttribute?.('data-ssml');
    if (ds) { const o = parseSsml(ds); if (o) { const r = applySsml(plainOf(n), o); push({ text: r.text, x: n, note: r.note }); return; } }
    if (n.localName === 'qti-simple-choice') { push({ text: `Option ${n.getAttribute('identifier')}: `, x: n, note: 'from the player' }); }
    for (const c of n.childNodes) walk(c, skipped);
  };
  walk(x, null); return out;
}

// ---- rendering the page (1:1 with the XML) ----------------------------------------------------------------------------
let X = []; let R = new Map(); // index → XML element; XML element → rendered element
const HTMLOK = ['p', 'h2', 'h3', 'div', 'span', 'strong', 'em', 'img', 'br', 'sub', 'sup', 'ul', 'ol', 'li'];
function renderXml(n) {
  if (n.nodeType === 3) return document.createTextNode(n.data);
  if (n.nodeType !== 1) return document.createComment('');
  let r;
  if (n.namespaceURI === MML) { r = document.createElementNS(MML, n.localName); for (const a of n.attributes) r.setAttribute(a.name, a.value); }
  else if (n.namespaceURI === SSMLNS) { r = document.createElement('span'); r.className = 'ssml-el'; r.title = `SSML ${n.localName}${n.getAttribute('alias') ? ': said as “' + n.getAttribute('alias') + '”' : ''} (read and kept; edit with More options)`; }
  else if (n.localName === 'qti-choice-interaction') r = document.createElement('div');
  else if (n.localName === 'qti-prompt') { r = document.createElement('p'); r.className = 'prompt'; }
  else if (n.localName === 'qti-simple-choice') { r = document.createElement('div'); r.className = 'choice'; }
  else r = document.createElement(HTMLOK.includes(n.localName) ? n.localName : 'span');
  if (n.namespaceURI === QTI) for (const a of n.attributes) { if (['src', 'width', 'height', 'class'].includes(a.name) || a.name.startsWith('data-')) r.setAttribute(a.name, a.value); if (a.name === 'alt') r.setAttribute('alt', a.value); }
  if (n.localName === 'img' && n.getAttribute('data-qte-needs-description')) r.classList.add('needs');
  const i = X.push(n) - 1; r.dataset.x = i; R.set(n, r);
  for (const c of n.childNodes) r.appendChild(renderXml(c));
  return r;
}
function renderPaper(paper) {
  X = []; R = new Map();
  const cm = q(S.doc.documentElement, 'qti-companion-materials-info');
  const mat = document.createElement('div'); mat.className = 'mat';
  mat.innerHTML = `<span>Students may use:</span>${cm ? [...cm.children].map((m) => `<span class="chipm">${I.calc}${h(materialName(m))}</span>`).join('') : '<span class="muted">nothing extra</span>'}<button type="button" class="pbtn" data-act="materials" data-k="b-materials">Materials…</button>`;
  paper.appendChild(mat);
  blocks().forEach((b, bi) => {
    const r = renderXml(b); r.classList.add('blk'); r.tabIndex = 0; r.dataset.k = 'blk-' + bi; r.dataset.b = bi;
    if (b.localName === 'qti-choice-interaction') r.classList.add('obj');
    if (['p', 'h2'].includes(b.localName)) { r.contentEditable = 'true'; r.spellcheck = false; }
    r.setAttribute('aria-label', `${describe(b)}${b.getAttribute('data-catalog-idref') ? ', has alternatives' : ''}`);
    r.setAttribute('role', 'group'); r.setAttribute('aria-roledescription', b.localName === 'p' ? 'paragraph' : 'block');
    if (catalogFor(b, false)) r.classList.add('has-alt');
    if (S.cur && blockOf(S.cur) === b) r.classList.add('cur');
    paper.appendChild(r);
  });
  if (S.cur && S.cur.localName === 'img') R.get(S.cur)?.classList.add('cur');
}
function materialName(m) {
  const d = q(m, 'qti-description')?.textContent;
  if (m.localName === 'qti-calculator') return `Calculator (${q(m, 'qti-calculator-type')?.textContent || '?'})`;
  if (m.localName === 'qti-rule') return d || 'Ruler';
  if (m.localName === 'qti-protractor') return d || 'Protractor';
  if (m.localName === 'qti-digital-material') return m.getAttribute('label') || q(m, 'qti-file-href')?.textContent || 'Digital material';
  if (m.localName === 'qti-physical-material') return m.textContent.trim();
  return m.localName;
}
/** Balloons in the margin: one per catalog, at its first anchor (Word's comments). */
function balloons() {
  const out = [];
  for (const cat of qall(S.doc, 'qti-catalog')) {
    const id = cat.getAttribute('id'); const anchors = [...body().querySelectorAll(`[data-catalog-idref="${id}"]`)];
    const sups = [...cat.children].filter((c) => c.localName === 'qti-card').map((c) => c.getAttribute('support'));
    if (S.filter !== 'all' && !sups.includes(S.filter)) continue;
    out.push({ id, anchors, sups, cat });
  }
  return out;
}
function placeBalloons() {
  const ul = $('#balloons'); if (!ul) return; const top0 = ul.getBoundingClientRect().top; let last = -1e9;
  for (const li of $$('#balloons > li')) { const a = R.get(X[+li.dataset.anchor]); let y = a ? a.getBoundingClientRect().top - top0 : 0; y = Math.max(y, last + 8); li.style.top = y + 'px'; last = y + li.offsetHeight; }
  ul.style.height = (last + 20) + 'px';
}

// ---- shell ------------------------------------------------------------------------------------------------------------------
const MENUS = () => [
  ['File', [['Save', () => { S.saved = xmlString(); say('Saved wind.xml'); render(); }, 'Ctrl+S'], ['Show QTI', () => openXml()]]],
  ['Edit', [['Undo', undo, 'Ctrl+Z'], ['Find…', () => openFind(), 'Ctrl+F']]],
  ['View', [['Edit the item', () => setPreview(false)], ['Preview as a student…', () => setPreview(true)], '-', ...[['all', 'Show all alternatives'], ...SUPPORTS.filter((s) => ['sign-language', 'glossary-on-screen', 'keyword-translation', 'long-description', 'simplified-language-portions'].includes(s[0])).map((s) => [s[0], 'Show only: ' + s[1]])].map(([k, t]) => [`${S.filter === k ? '✓ ' : ''}${t}`, () => { S.filter = k; render(); }])]],
  ['Insert', [['Materials for the student…', () => openMaterials()]]],
  ['Review', [['Alternative…', () => openAlternative(), 'Alt+F2'], ['Glossary…', () => openGlossary()], ['Translate word…', () => openTranslate()], '-', ['Pronunciation…', () => openPronunciation()], ['Do not read aloud…', () => openNoRead()], ['Read aloud', () => openRead(true), 'Ctrl+Alt+Space'], '-', ['Check accessibility', () => openPane('check')], ['Next problem', () => nextProblem(), 'F8'], ['Preview as a student…', () => setPreview(true)]]],
  ['Help', [['Keyboard shortcuts', openKeys, 'F1']]],
];
function renderMenubar() {
  $('#menubar').innerHTML = MENUS().map(([t, items], i) => `<li role="none"><button class="mtop" role="menuitem" aria-haspopup="menu" aria-expanded="${S.menu === i}" data-k="menu-${i}" data-menu="${i}" tabindex="${i === 0 ? 0 : -1}">${t}</button>${S.menu === i ? `<ul class="menu" role="menu" aria-label="${t}">${items.map((x, j) => (x === '-' ? '<li role="separator" class="msep"></li>' : `<li role="none"><button class="mi" role="menuitem" tabindex="-1" data-mi="${i}:${j}" data-k="mi-${i}-${j}">${h(x[0])}${x[2] ? `<span class="k">${x[2]}</span>` : ''}</button></li>`)).join('')}</ul>` : ''}</li>`).join('');
}
function openMenu(i) { S.menu = i; renderMenubar(); $('#menubar .menu .mi')?.focus(); }
function closeMenu(refocus = true) { const i = S.menu; S.menu = null; renderMenubar(); const back = S.menuReturn && $(`[data-k="${S.menuReturn}"]`); S.menuReturn = null; if (refocus) (back || $(`[data-k="menu-${i}"]`))?.focus(); }
const tb = (label, act, o = {}) => `<button class="tbtn" type="button" data-act="${act}" data-k="tb-${act}"${o.title ? ` title="${h(o.title)}"` : ''}${o.pressed !== undefined ? ` aria-pressed="${o.pressed}"` : ''}>${o.icon || ''}${h(label)}</button>`;
function renderToolbar() {
  $('#toolbar').innerHTML = `<span class="tb-lbl">Review</span>${tb('Alternative…', 'alt', { icon: I.alt, title: 'Alternative content for the block or selection (Alt+F2)' })}${tb('Glossary…', 'glossary', { icon: I.book })}${tb('Translate word…', 'translate', { icon: I.globe })}<span class="tb-sep"></span>${tb('Pronunciation…', 'pron', { icon: I.say })}${tb('Do not read aloud…', 'noread', { icon: I.mute })}${tb('Read aloud', 'read', { icon: I.play, title: 'Ctrl+Alt+Space' })}<span class="tb-sep"></span>${tb('Check accessibility', 'check', { icon: I.check })}${tb('Preview as a student', 'preview', { icon: I.eye, pressed: S.preview })}`;
  const bs = $$('#toolbar .tbtn'); const keep = bs.find((b) => b.dataset.k === S.tbFocus) || bs[0]; bs.forEach((b) => { b.tabIndex = b === keep ? 0 : -1; });
}
function renderAll() {
  document.getElementById('wtitle').textContent = 'wind.xml — QTI Editor';
  renderMenubar(); renderToolbar();
  const db = $('#docbody');
  if (S.preview) { db.innerHTML = `<div class="desk preview" role="region" aria-label="Student preview">${studentView()}</div>`; }
  else {
    db.innerHTML = `<div class="desk" role="region" aria-label="Item"><div class="sheetrow"><article class="paper" id="paper" aria-label="Wind speed"></article><aside class="margin" aria-labelledby="mh"><h2 id="mh">Alternatives${S.filter !== 'all' ? ': ' + h(supLabel(S.filter)) : ''}</h2><ul id="balloons"></ul></aside></div></div>`;
    renderPaper($('#paper'));
    $('#balloons').innerHTML = balloons().map((b, i) => `<li class="balloon ${S.cur && b.anchors.includes(S.cur) ? 'cur' : ''}" data-anchor="${X.indexOf(b.anchors[0])}"><b>${h(b.anchors.length ? describe(b.anchors[0]) : 'Not used')}${b.anchors.length > 1 ? ` <span class="muted">(${b.anchors.length}×)</span>` : ''}</b><span class="sup">${b.sups.map((s) => `<span class="tag">${h(supLabel(s))}</span>`).join('')}</span><span class="acts"><button type="button" class="btn small" data-editcat="${h(b.id)}" data-k="bal-${i}" aria-label="Edit the alternatives of ${h(b.anchors.length ? describe(b.anchors[0]) : b.id)}">Edit</button><button type="button" class="btn small" data-gocat="${h(b.id)}" data-k="balgo-${i}" aria-label="Go to ${h(b.anchors.length ? describe(b.anchors[0]) : b.id)}">Go to</button></span></li>`).join('') || `<li class="muted" style="position:static">${S.filter === 'all' ? 'No alternatives yet. Select a paragraph or word and choose Review › Alternative…' : 'None for this support.'}</li>`;
    requestAnimationFrame(placeBalloons);
  }
  renderSide(); renderStatus();
}
function renderStatus() {
  const n = issues().filter((i) => i.sev !== 'tip').length;
  $('#status').innerHTML = `<span class="grow" aria-hidden="true">${h(S.toast || 'Ready')}</span><button type="button" data-act="check" data-k="st-check">Accessibility: ${n ? `<span class="warn-t">Investigate (${n})</span>` : '<span class="ok-t">Good to go</span>'}</button><span>Language: English</span><span class="views" role="group" aria-label="View"><button type="button" aria-pressed="${!S.preview}" data-act="edit" data-k="v-edit">Edit</button><button type="button" aria-pressed="${S.preview}" data-act="preview" data-k="v-prev">Student preview</button></span>`;
}

// ---- side: Properties | Accessibility, and the task panes ----------------------------------------------------------------
function openPane(p) { S.pane = p; S.focusAfter = 'pane-close'; if (p === 'check') S.seen.check = true; render(); }
function renderSide() {
  const s = $('#side');
  if (S.pane === 'props') { s.innerHTML = `<div class="ptabs" role="tablist" aria-label="Properties">${[['props', 'Properties'], ['a11y', `Accessibility (${a11yCount(S.cur)})`]].map(([k, t]) => `<button class="ptab" role="tab" id="pt-${k}" aria-selected="${S.ptab === k}" tabindex="${S.ptab === k ? 0 : -1}" data-ptab="${k}" data-k="ptab-${k}" aria-controls="ppanel">${h(t)}</button>`).join('')}</div><div class="sidebody"><div class="pane" role="tabpanel" id="ppanel" aria-labelledby="pt-${S.ptab}">${S.ptab === 'a11y' ? a11yPane() : propsPane()}</div></div>`; return; }
  const title = { check: 'Accessibility check', read: 'Read aloud', profile: 'Student profile (PNP)' }[S.pane];
  s.innerHTML = `<div class="panehead" id="sidehead">${h(title)}<span class="grow"></span><button type="button" class="tbtn" data-act="closepane" data-k="pane-close" aria-label="Close ${h(title)}">${I.x}</button></div><div class="sidebody"><div class="pane" role="region" aria-labelledby="sidehead">${S.pane === 'check' ? checkPane() : S.pane === 'read' ? readPane() : profilePane()}</div></div>`;
}
function a11yCount(x) { if (!x) return 0; let n = 0; for (const a of ['aria-label', 'aria-describedby', 'aria-live', 'aria-hidden', 'role', 'data-qti-suppress-tts', 'data-ssml', 'data-catalog-idref', 'data-qti-a11y-content-role']) if (x.getAttribute?.(a)) n++; if (x.localName === 'img' && x.getAttribute('alt')) n++; if (/qti-keyword-emphasis|qti-visually-hidden/.test(x.getAttribute('class') || '')) n++; return n; }
function crumbs(x) { const out = []; for (let n = x; n && n !== body(); n = n.parentNode) out.unshift(describe(n)); return ['Item', ...out].join(' › '); }
function propsPane() {
  const x = S.cur; if (!x) return '<p class="muted">Select a block on the page.</p>';
  return `<div class="crumbs">${h(crumbs(x))}</div><p>Properties of ${h(describe(x))} as in step 2. Accessibility is on the next tab.</p><button type="button" class="btn" data-ptab="a11y" data-k="go-a11y">Accessibility…</button>`;
}
const fld = (label, ctl, help = '', id = '') => `<div class="field"><label${id ? ` for="${id}"` : ''}>${label}</label>${ctl}${help ? `<span class="help">${help}</span>` : ''}</div>`;
function a11yPane() {
  const x = S.cur; if (!x) return '<p class="muted">Select a block, a picture or a word on the page.</p>';
  const isImg = x.localName === 'img'; const cat = catalogFor(x, false);
  const parts = [...x.querySelectorAll?.('*') || []].filter((c) => c.getAttribute?.('data-ssml') || c.getAttribute?.('data-qti-suppress-tts') || c.getAttribute?.('data-catalog-idref') || c.localName === 'math' || c.namespaceURI === SSMLNS || c.localName === 'img');
  const tts = x.getAttribute('data-qti-suppress-tts') || '';
  let html = `<div class="crumbs">${h(crumbs(x))}</div>`;
  if (isImg) {
    const deco = x.getAttribute('alt') === '' && !x.getAttribute('data-qte-needs-description');
    html += `<div class="sec"><h3>Alt text</h3>${fld('Description', `<textarea class="inp" id="a-alt" data-attr="alt" data-k="a-alt"${deco ? ' disabled' : ''} aria-invalid="${!!x.getAttribute('data-qte-needs-description')}">${h(x.getAttribute('alt'))}</textarea>`, x.getAttribute('data-qte-needs-description') ? '<span class="err-t">Not described yet (ALT-01): describe it, or mark it as decorative.</span>' : 'What the picture shows, for students who cannot see it.', 'a-alt')}
      ${fld('', `<label class="chk"><input type="checkbox" data-deco="1" data-k="a-deco"${deco ? ' checked' : ''}>Mark as decorative</label>`, 'Only for pictures that add nothing (alt="").')}</div>`;
  }
  html += `<div class="sec"><h3>Alternatives</h3>${cat ? `<ul class="plain" style="margin:0 0 6px;padding-left:18px">${[...cat.children].filter((c) => c.localName === 'qti-card').map((c) => `<li>${h(supLabel(c.getAttribute('support')))}</li>`).join('')}</ul>` : '<p class="muted" style="margin:0 0 6px">None.</p>'}<button type="button" class="btn small" data-act="alt" data-k="a-addalt">Alternative…</button></div>`;
  html += `<div class="sec"><h3>Read aloud</h3>${fld('Do not read aloud', `<select class="sel" id="a-tts" data-attr="data-qti-suppress-tts" data-k="a-tts"><option value="">Read normally</option><option value="computer-read-aloud"${tts === 'computer-read-aloud' ? ' selected' : ''}>Not by read-aloud</option><option value="screen-reader"${tts === 'screen-reader' ? ' selected' : ''}>Not by screen readers</option><option value="all"${tts === 'all' ? ' selected' : ''}>Not at all</option></select>`, 'Still visible on screen (data-qti-suppress-tts).', 'a-tts')}
    ${fld('Pronunciation', `<span>${x.getAttribute('data-ssml') ? h(applySsml(plainOf(x), parseSsml(x.getAttribute('data-ssml')) || {}).note || 'set') : '<span class="muted">as written</span>'} <button type="button" class="btn small" data-act="pron" data-k="a-pron">Pronunciation…</button></span>`)}
    <button type="button" class="btn small" data-act="listen-cur" data-k="a-listen">${I.play}Listen to this</button></div>`;
  if (parts.length) html += `<div class="sec"><h3>Parts with their own settings</h3><ul class="plain" style="margin:0;padding-left:0;list-style:none">${parts.map((c) => `<li style="margin:3px 0"><button type="button" class="btn small" data-x="${X.indexOf(c)}" data-pick="1" data-k="part-${X.indexOf(c)}">${h(describe(c))}</button> <span class="help">${h([c.getAttribute('data-ssml') && 'pronunciation', c.getAttribute('data-qti-suppress-tts') && 'not read aloud', c.getAttribute('data-catalog-idref') && 'alternatives', c.namespaceURI === SSMLNS && 'SSML ' + c.localName].filter(Boolean).join(', '))}</span></li>`).join('')}</ul></div>`;
  html += `<div class="sec"><h3>For screen readers</h3>${fld('Screen reader label', `<input class="inp" id="a-label" type="text" value="${h(x.getAttribute('aria-label') || '')}" data-attr="aria-label" data-k="a-label">`, 'aria-label', 'a-label')}
    ${fld('Described by', `<select class="sel" id="a-desc" data-attr="aria-describedby" data-k="a-desc"><option value="">(none)</option>${[...S.doc.querySelectorAll('[id]')].filter((e) => e !== x && body().contains(e)).map((e) => `<option value="${h(e.getAttribute('id'))}"${x.getAttribute('aria-describedby') === e.getAttribute('id') ? ' selected' : ''}>${h(e.getAttribute('id'))} — ${h(describe(e))}</option>`).join('')}</select>`, 'Only existing ids (IDREF-01).', 'a-desc')}
    ${fld('Announce changes', `<select class="sel" id="a-live" data-attr="aria-live" data-k="a-live">${['', 'polite', 'assertive', 'off'].map((v) => `<option value="${v}"${(x.getAttribute('aria-live') || '') === v ? ' selected' : ''}>${v || '(not set)'}</option>`).join('')}</select>`, 'aria-live', 'a-live')}
    ${fld('', `<label class="chk"><input type="checkbox" data-bool="aria-hidden" data-k="a-hidden"${x.getAttribute('aria-hidden') === 'true' ? ' checked' : ''}>Hide from screen readers</label>`, 'aria-hidden; the content stays visible.')}
    ${fld('Content role', `<select class="sel" id="a-role2" data-attr="data-qti-a11y-content-role" data-k="a-role2">${['', 'screen-reader-orientation', 'long-description'].map((v) => `<option value="${v}"${(x.getAttribute('data-qti-a11y-content-role') || '') === v ? ' selected' : ''}>${v || '(none)'}</option>`).join('')}</select>`, 'data-qti-a11y-content-role', 'a-role2')}
    ${fld('', `<label class="chk"><input type="checkbox" data-class="qti-keyword-emphasis" data-k="a-kw"${(x.getAttribute('class') || '').includes('qti-keyword-emphasis') ? ' checked' : ''}>Emphasise for students who need it</label>`, 'qti-keyword-emphasis')}
    ${fld('', `<label class="chk"><input type="checkbox" data-class="qti-visually-hidden" data-k="a-vh"${(x.getAttribute('class') || '').includes('qti-visually-hidden') ? ' checked' : ''}>Only for screen readers</label>`, 'qti-visually-hidden')}
    <button type="button" class="btn small" data-act="aria-all" data-k="a-all">All ARIA attributes (46)…</button></div>`;
  return html;
}

// ---- accessibility check (Word's checker: errors, warnings, tips, each with fixes) -------------------------------------
function issues() {
  const out = []; const add = (sev, rule, x, msg, acts) => out.push({ sev, rule, x, msg, acts });
  for (const img of qall(body(), 'img')) {
    if (img.getAttribute('data-qte-needs-description')) add('error', 'ALT-01', img, 'Picture not described yet', [['Describe…', 'describe'], ['Mark as decorative', 'deco']]);
  }
  for (const e of body().querySelectorAll('[data-catalog-idref]')) if (!catalogById(e.getAttribute('data-catalog-idref'))) add('error', 'CAT-01', e, `Refers to alternatives “${e.getAttribute('data-catalog-idref')}” that do not exist`, [['Remove the reference', 'unref']]);
  for (const cat of qall(S.doc, 'qti-catalog')) {
    const sups = [...cat.children].map((c) => c.getAttribute('support')); const dup = sups.find((s, i) => sups.indexOf(s) !== i);
    if (dup) add('error', 'CAT-02', cat, `Two cards for “${supLabel(dup)}” in ${cat.getAttribute('id')}`, []);
    for (const c of cat.children) if ([...c.children].filter((e) => e.getAttribute('default') === 'true').length > 1) add('error', 'CAT-02', cat, `More than one default in “${supLabel(c.getAttribute('support'))}”`, []);
    for (const f of cat.getElementsByTagNameNS(QTI, 'qti-file-href')) if (!PKG.includes(f.textContent.trim())) add('error', 'CAT-03', cat, `The file ${f.textContent.trim()} is not in the package`, []);
    if (!S.doc.querySelector(`[data-catalog-idref="${cat.getAttribute('id')}"]`)) add('warn', 'CAT', cat, `Alternatives “${cat.getAttribute('id')}” are not used by any content`, []);
  }
  for (const e of S.doc.querySelectorAll('[data-ssml]')) { const p = ssmlProblem(e.getAttribute('data-ssml')); if (p) add('error', 'SSML-01', e, `Pronunciation ${p}`, [['Fix pronunciation…', 'pron']]); }
  for (const e of S.doc.querySelectorAll('[aria-describedby]')) for (const id of e.getAttribute('aria-describedby').split(/\s+/)) if (!S.doc.querySelector(`[id="${id}"]`)) add('error', 'IDREF-01', e, `Described by “${id}”, which does not exist`, []);
  if (!S.doc.documentElement.getAttributeNS(XMLNS, 'lang')) add('error', 'LANG', null, 'The item has no language', []);
  for (const m of body().getElementsByTagNameNS(MML, 'math')) { const w = m.parentNode; const sup = w.getAttribute?.('data-qti-suppress-tts'); if (!m.getAttribute('alttext') && !sup && !w.getAttribute?.('data-ssml') && !w.getAttribute?.('aria-label')) add('tip', 'SPOKEN', w.localName === 'span' ? w : m, 'Formula: read-aloud will guess (“v equals d over t”)', [['Do not read aloud', 'noread-f'], ['Add a spoken text…', 'alt-spoken']]); }
  for (const ci of qall(body(), 'qti-choice-interaction')) if (!ci.getAttribute('data-catalog-idref')) add('tip', 'ALT', ci, 'The question has no alternatives (for example a sign-language video)', [['Alternative…', 'alt']]);
  return out;
}
function checkPane() {
  const all = issues(); const groups = [['error', 'Errors'], ['warn', 'Warnings'], ['tip', 'Tips']];
  const overview = balloons();
  return `<p class="help" style="margin-top:0">Like Word's checker: every problem with what to do about it. Also in the status bar and with F8. Checked: descriptions (ALT-01), hotspot labels (AUTH-09: no hotspots here), alternatives (CAT-01/02/03), pronunciation (SSML-01), references (IDREF-01), language.</p>
    ${groups.map(([k, t]) => { const g = all.filter((i) => i.sev === k); return `<details class="cgroup" open><summary data-k="cg-${k}">${t} (${g.length})</summary>${g.map((i, j) => `<div class="issue"><span class="sev ${k === 'error' ? 'err-t' : k === 'warn' ? 'warn-t' : 'muted'}">${k === 'error' ? 'Error' : k === 'warn' ? 'Warning' : 'Tip'}</span><span>${h(i.msg)} <span class="qn">${h(i.rule)}</span>${i.x && body().contains(i.x) ? ` <button type="button" class="link" data-x="${X.indexOf(i.x)}" data-pick="1" data-k="iss-go-${k}-${j}">${h(describe(i.x))}</button>` : ''}</span><span class="acts">${i.acts.map(([l, a]) => `<button type="button" class="btn small" data-fix="${a}" data-x="${X.indexOf(i.x)}" data-k="fix-${k}-${j}-${a}">${h(l)}</button>`).join('')}</span></div>`).join('') || '<p class="muted" style="margin:4px 0">None.</p>'}</details>`; }).join('')}
    <details class="cgroup" open><summary data-k="cg-over">Alternatives in this item (${overview.length})</summary><table class="t" style="width:100%"><thead><tr><th scope="col">Content</th><th scope="col">For</th></tr></thead><tbody>${overview.map((b) => `<tr><td>${h(b.anchors.map(describe).join(', ') || '—')}</td><td>${b.sups.map((s) => h(supLabel(s))).join(', ')}</td></tr>`).join('')}</tbody></table></details>`;
}
function nextProblem() {
  const all = issues().filter((i) => i.x && body().contains(i.x)); if (!all.length) { say('No accessibility problems'); render(); return; }
  S.probIdx = (S.probIdx + 1) % all.length; const p = all[S.probIdx]; select(p.x);
  say(`${p.sev === 'error' ? 'Error' : p.sev === 'warn' ? 'Warning' : 'Tip'} ${S.probIdx + 1} of ${all.length}: ${p.msg}`); S.pane = 'props'; S.ptab = 'a11y'; render();
}
function select(x) { S.cur = x; const b = blockOf(x); S.focusAfter = 'blk-' + blocks().indexOf(b); }

// ---- read aloud (Word's Read Aloud): transcript + the browser's voice -----------------------------------------------------
function readPane() {
  const x = S.readScope || body(); const segs = speech(x);
  const voice = 'speechSynthesis' in window && speechSynthesis.getVoices().length;
  return `<p class="help" style="margin-top:0">${S.readScope ? `Reading ${h(describe(S.readScope))}.` : 'Reading the whole item.'} This is what a read-aloud voice says; struck-through parts are not read. ${voice ? '' : '<span class="warn-t">This browser has no voice; the transcript shows what would be said.</span>'}</p>
    <div class="row-flex" style="margin:0 0 8px"><button type="button" class="btn primary" data-act="speak" data-k="r-play">${I.play}Play</button><button type="button" class="btn" data-act="hush" data-k="r-stop">${I.stop}Stop</button>${S.readScope ? '<button type="button" class="btn" data-act="read-all" data-k="r-all">Whole item</button>' : ''}</div>
    <ol class="script" aria-label="What will be read">${segs.map((s, i) => `<li class="${s.skip ? 'skip' : ''} ${S.reading === i ? 'now' : ''}">${h(s.text)}${s.skip || s.note ? `<span class="note">${h(s.skip || s.note)}</span>` : ''}</li>`).join('')}</ol>`;
}
function openRead(all) { S.readScope = all ? null : S.cur; S.pane = 'read'; S.seen.read = true; S.focusAfter = 'r-play'; render(); }
function speak(segs) {
  S.spoke = segs.filter((s) => !s.skip).map((s) => s.text).join(' ').replace(/\s+/g, ' ').trim();
  if (!('speechSynthesis' in window)) { say('No speech in this browser'); return; }
  speechSynthesis.cancel(); let i = -1;
  const live = segs.map((s, j) => [s, j]).filter(([s]) => !s.skip);
  for (const [s, j] of live) { const u = new SpeechSynthesisUtterance(s.text); u.lang = 'en'; u.onstart = () => { $$('.reading').forEach((e) => e.classList.remove('reading')); R.get(s.x)?.classList.add('reading'); S.reading = j; i = j; const li = $$('.script li')[j]; $$('.script li.now').forEach((e) => e.classList.remove('now')); li?.classList.add('now'); }; u.onend = () => { if (j === live[live.length - 1][1]) { $$('.reading').forEach((e) => e.classList.remove('reading')); S.reading = null; } }; speechSynthesis.speak(u); }
  void i;
}

// ---- dialogs ---------------------------------------------------------------------------------------------------------------
function openDialog(d) {
  S.dlg = d; S.dlgReturn = d.ret || document.activeElement?.dataset?.k;
  let root = $('#dlgroot'); if (!root) { root = document.createElement('div'); root.id = 'dlgroot'; document.body.appendChild(root); }
  root.innerHTML = `<div class="scrim"><div class="dlg ${d.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="dlgtitle"><h2 id="dlgtitle">${h(d.title)}</h2><div class="dlgbody" id="dlgbody">${d.body}</div><div class="dlgbtns">${d.buttons.map((b) => `<button type="button" class="btn ${b.primary ? 'primary' : ''} ${b.danger ? 'danger' : ''}" data-dact="${b.act}">${h(b.label)}</button>`).join('')}</div></div></div>`;
  const app = $('#app'); app.inert = true; app.setAttribute('aria-hidden', 'true');
  d.init?.($('#dlgroot .dlg'));
  ($('#dlgroot [data-autofocus]') || $('#dlgroot .dlgbody input, #dlgroot .dlgbody select, #dlgroot .dlgbody textarea, #dlgroot .dlgbody [tabindex="0"]') || $('#dlgroot .btn.primary')).focus();
}
function closeDialog() { S.dlg = null; $('#dlgroot').innerHTML = ''; const app = $('#app'); app.inert = false; app.removeAttribute('aria-hidden'); S.focusAfter = S.focusAfter || S.dlgReturn; render(); }
function dlgAct(a) { const d = S.dlg; if (!d) return; const keep = d.onAct?.(a, $('#dlgroot .dlg')); if (keep !== false) closeDialog(); }
/** The target of a Review command: the selection (a word), else the current element, else the block with focus. */
function target() { return S.cur || blocks()[1]; }

/** Review › Alternative…: alternative content per support for the block or the selected word (the catalog). */
function openAlternative(presetSup) {
  const x = target(); if (!x) return;
  const cat = catalogFor(x, false); const has = (k) => !!cardOf(cat, k);
  const st = { sel: Math.max(0, SUPPORTS.findIndex((s) => s[0] === (presetSup || 'sign-language'))) };
  const editor = (dl) => {
    const [k, label, d, kind, media] = SUPPORTS[st.sel]; const card = cardOf(cat, k);
    const file = card ? q(card, 'qti-file-href')?.textContent.trim() : ''; const html = card ? [...(q(card, 'qti-html-content')?.children || [])].map((p) => p.textContent).join('\n\n') : '';
    const files = PKG.filter((f) => !media || mimeOf(f).startsWith(media));
    const ed = dl.querySelector('#alt-ed');
    if (kind === 'langs') { ed.innerHTML = `<p>Word translations are added per word: select the word and choose <b>Translate word…</b>.</p>`; return; }
    ed.innerHTML = `<h3 style="margin:0 0 6px;font-size:var(--qe-fs-ui)">${h(label)}</h3><p class="help" style="margin:0 0 8px">${h(d)}. Students see it only when their profile asks for it (support “${k}”).</p>
      ${kind === 'file' ? fld('File', `<select class="sel" id="alt-file"><option value="">(choose a file in the package)</option>${files.map((f) => `<option${f === file ? ' selected' : ''}>${h(f)}</option>`).join('')}</select>`, 'Files must be in the package (CAT-03). Adding a new file goes through Media.', 'alt-file') : ''}
      ${fld(kind === 'file' ? 'Caption (optional)' : 'Text', `<textarea class="inp" id="alt-text">${h(html)}</textarea>`, 'A blank line starts a new paragraph.', 'alt-text')}
      ${fld('Language', `<select class="sel" id="alt-lang"><option value="">Same as the item</option>${LANGS.map(([c, n]) => `<option value="${c}"${card?.getAttributeNS(XMLNS, 'lang') === c ? ' selected' : ''}>${n}</option>`).join('')}</select>`, '', 'alt-lang')}
      ${card ? '<button type="button" class="btn small danger" id="alt-remove">Remove this alternative</button>' : ''}`;
    dl.querySelector('#alt-remove')?.addEventListener('click', () => { change(() => removeCard(cat, k), `${label} removed (Ctrl+Z brings it back)`); S.dlg = null; $('#dlgroot').innerHTML = ''; const app = $('#app'); app.inert = false; app.removeAttribute('aria-hidden'); S.focusAfter = S.dlgReturn; });
  };
  const draw = (dl) => { const ul = dl.querySelector('#alt-list'); ul.innerHTML = SUPPORTS.map((s, i) => `<li role="option" id="sup-${i}" aria-selected="${i === st.sel}" class="${has(s[0]) ? 'has' : ''}" data-i="${i}"><b>${h(s[1])}</b><span class="d">${h(s[2])}</span></li>`).join(''); ul.setAttribute('aria-activedescendant', 'sup-' + st.sel); ul.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); editor(dl); };
  openDialog({ title: `Alternatives for ${describe(x)}`, wide: true, body: `<p class="help" style="margin-top:0">Content for students who need something else: a video in sign language, easier words, a long description… Choose what kind, then give it.</p><div style="display:grid;grid-template-columns:300px 1fr;gap:14px"><ul class="optlist" id="alt-list" role="listbox" tabindex="0" aria-label="Kind of alternative" data-autofocus></ul><div id="alt-ed"></div></div>`,
    buttons: [{ label: 'OK', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    init: (dl) => { draw(dl); const ul = dl.querySelector('#alt-list'); ul.addEventListener('keydown', (e) => { const k = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (k) { e.preventDefault(); st.sel = (st.sel + k + SUPPORTS.length) % SUPPORTS.length; draw(dl); } }); ul.addEventListener('click', (e) => { const li = e.target.closest('[data-i]'); if (li) { st.sel = +li.dataset.i; draw(dl); } }); },
    onAct: (a, dl) => {
      if (a !== 'ok') return true;
      const [k, label, , kind, media] = SUPPORTS[st.sel]; if (kind === 'langs') return true;
      const file = dl.querySelector('#alt-file')?.value || ''; const text = dl.querySelector('#alt-text').value.trim(); const lang = dl.querySelector('#alt-lang').value;
      if (kind === 'file' && !file) { say('Choose a file'); dl.querySelector('#alt-file').focus(); return false; }
      if (kind !== 'file' && !text) { say('Give the text'); dl.querySelector('#alt-text').focus(); return false; }
      change(() => { const c = catalogFor(x, true); const card = setCard(c, k, (cd) => { if (text) cd.appendChild(htmlContent(text)); if (file) cd.appendChild(el('qti-file-href', { 'mime-type': mimeOf(file) }, [file])); }); if (lang) card.setAttributeNS(XMLNS, 'xml:lang', lang); }, `${label} added to ${describe(x)}; it shows in the margin`);
      void media; return true;
    } });
}
/** Review › Glossary…: a word and its meaning; every occurrence points to one catalog (impl §3.7.10.2). */
function selectedWord() { return S.sel ? S.sel.node.data.slice(S.sel.start, S.sel.end).trim() : ''; }
function glossaryCatalog(term, create) { const id = 'glossary-' + term.toLowerCase().replace(/[^a-z0-9]+/g, '-'); let cat = catalogById(id); if (!cat && create) { cat = el('qti-catalog', { id }); catalogInfo(true).appendChild(cat); } return cat; }
function markTerm(term, every) {
  const id = glossaryCatalog(term, true).getAttribute('id'); let n = 0;
  if (S.sel && selectedWord().toLowerCase() === term.toLowerCase()) { spanForSelection({ ...S.sel, start: S.sel.start + (S.sel.node.data.slice(S.sel.start, S.sel.end).length - S.sel.node.data.slice(S.sel.start, S.sel.end).trimStart().length), end: S.sel.end - (S.sel.node.data.slice(S.sel.start, S.sel.end).length - S.sel.node.data.slice(S.sel.start, S.sel.end).trimEnd().length) }, { 'data-catalog-idref': id }); n++; S.sel = null; if (!every) return n; }
  const re = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  const walk = (node) => { for (const c of [...node.childNodes]) { if (c.nodeType === 3) { if (c.parentNode.getAttribute?.('data-catalog-idref') === id) continue; const m = re.exec(c.data); if (m) { wrapText(c, m.index, m.index + m[0].length, { 'data-catalog-idref': id }); n++; if (!every) return true; } } else if (c.nodeType === 1 && c.namespaceURI === QTI && !['qti-choice-interaction'].includes(c.localName)) { if (walk(c) && !every) return true; } } return false; };
  if (every || !n) walk(body());
  return n;
}
function openGlossary() {
  const w = selectedWord();
  openDialog({ title: 'Glossary', body: `${fld('Word', `<input class="inp" id="g-term" type="text" value="${h(w)}" data-autofocus>`, w ? 'From your selection.' : 'Type the word as it is in the text.', 'g-term')}${fld('Meaning', `<textarea class="inp" id="g-def"></textarea>`, 'Shown to students whose profile has “glossary on screen”.', 'g-def')}${fld('', '<label class="chk"><input type="checkbox" id="g-all" checked>Every place this word appears</label>', 'All places point to one glossary entry.')}`,
    buttons: [{ label: 'Add to glossary', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    onAct: (a, dl) => {
      if (a !== 'ok') return true;
      const term = dl.querySelector('#g-term').value.trim(); const def = dl.querySelector('#g-def').value.trim();
      if (!term || !def) { say(!term ? 'Give the word' : 'Give the meaning'); (term ? dl.querySelector('#g-def') : dl.querySelector('#g-term')).focus(); return false; }
      let n = 0;
      change(() => { n = markTerm(term, dl.querySelector('#g-all').checked); setCard(glossaryCatalog(term, true), 'glossary-on-screen', (c) => c.appendChild(htmlContent(def))); }, '');
      setTimeout(() => say(n ? `“${term}” is in the glossary (${n} place${n > 1 ? 's' : ''})` : `“${term}” was not found in the text`), 0);
      return true;
    } });
}
function openTranslate() {
  const w = selectedWord(); const cat0 = w && glossaryCatalog(w, false); const card0 = cardOf(cat0, 'keyword-translation');
  const rows = card0 ? [...card0.children].map((e) => ({ lang: e.getAttributeNS(XMLNS, 'lang'), text: e.textContent.trim(), def: e.getAttribute('default') === 'true', data: [...e.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `${a.name.slice(5)}=${a.value}`).join(' ') })) : [{ lang: 'nl', text: '', def: true, data: '' }];
  const draw = (dl) => { dl.querySelector('#t-rows').innerHTML = rows.map((r, i) => `<tr><td><select class="sel" data-tl="${i}" aria-label="Language ${i + 1}">${LANGS.map(([c, n]) => `<option value="${c}"${c === r.lang ? ' selected' : ''}>${n}</option>`).join('')}</select></td><td><input class="inp" type="text" data-tt="${i}" value="${h(r.text)}" aria-label="Translation ${i + 1}"></td><td><input type="radio" name="t-def" data-td="${i}"${r.def ? ' checked' : ''} aria-label="Default ${i + 1}"></td><td><input class="inp" type="text" data-tx="${i}" value="${h(r.data)}" placeholder="name=value" aria-label="Extra data attributes ${i + 1}"></td></tr>`).join(''); };
  openDialog({ title: 'Translate word', wide: true, body: `${fld('Word', `<input class="inp" id="t-term" type="text" value="${h(w)}" data-autofocus>`, '', 't-term')}<table class="t" style="width:100%"><thead><tr><th scope="col">Language</th><th scope="col">Translation</th><th scope="col">Default</th><th scope="col">Extra (data-…)</th></tr></thead><tbody id="t-rows"></tbody></table><p><button type="button" class="btn small" id="t-add">Add a language</button></p><p class="help">For students whose profile has “keyword translation” in their language (one card, an entry per language, xml:lang; one default).</p>`,
    buttons: [{ label: 'OK', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    init: (dl) => { draw(dl); dl.addEventListener('input', (e) => { const t = e.target; if (t.dataset.tt) rows[+t.dataset.tt].text = t.value; if (t.dataset.tx) rows[+t.dataset.tx].data = t.value; }); dl.addEventListener('change', (e) => { const t = e.target; if (t.dataset.tl) rows[+t.dataset.tl].lang = t.value; if (t.dataset.td) rows.forEach((r, i) => { r.def = i === +t.dataset.td; }); }); dl.querySelector('#t-add').addEventListener('click', () => { rows.push({ lang: 'de', text: '', def: false, data: '' }); draw(dl); dl.querySelector(`[data-tt="${rows.length - 1}"]`).focus(); }); },
    onAct: (a, dl) => {
      if (a !== 'ok') return true;
      const term = dl.querySelector('#t-term').value.trim(); const ok = rows.filter((r) => r.text.trim());
      if (!term || !ok.length) { say('Give the word and at least one translation'); return false; }
      change(() => { markTerm(term, true); setCard(glossaryCatalog(term, true), 'keyword-translation', (c) => { for (const r of ok) { const e = el('qti-card-entry', { 'xml:lang': r.lang, default: r.def ? 'true' : undefined }); for (const kv of r.data.split(/\s+/).filter(Boolean)) { const [k, v = ''] = kv.split('='); if (/^[a-z][a-z0-9-]*$/.test(k)) e.setAttribute('data-' + k, v); } e.appendChild(el('qti-html-content', {}, [r.text.trim()])); c.appendChild(e); } }); }, `Translations of “${term}”: ${ok.map((r) => langName(r.lang)).join(', ')}`);
      return true;
    } });
}
/** Review › Pronunciation…: data-ssml on the selection (ADR 0014: data-ssml in the UI). */
function openPronunciation() {
  let x = S.sel ? null : S.cur; const text = S.sel ? selectedWord() : x ? plainOf(x) : '';
  if (!text) { say('Select a word or number first'); render(); return; }
  const o0 = (x && parseSsml(x.getAttribute('data-ssml') || '')) || {};
  const mode0 = o0.sub ? 'sub' : o0['say-as'] ? 'sayas' : o0.phoneme ? 'phoneme' : 'sub';
  const sel0 = S.sel;
  const build = (dl) => { const m = dl.querySelector('input[name="p-mode"]:checked').value; const o = {}; if (m === 'sub' && dl.querySelector('#p-alias').value.trim()) o.sub = { alias: dl.querySelector('#p-alias').value.trim() }; if (m === 'sayas') o['say-as'] = { 'interpret-as': dl.querySelector('#p-as').value }; if (m === 'phoneme' && dl.querySelector('#p-ph').value.trim()) o.phoneme = { ph: dl.querySelector('#p-ph').value.trim(), alphabet: dl.querySelector('#p-alpha').value }; const r = dl.querySelector('#p-rate').value; if (r) o.prosody = { rate: r }; const b = dl.querySelector('#p-break').value; if (b) o.break = { strength: b }; return o; };
  const preview = (dl) => { const o = build(dl); const r = applySsml(text, o); dl.querySelector('#p-out').textContent = `Will be read as: “${r.text}”${r.note ? ' — ' + r.note : ''}`; return r; };
  openDialog({ title: `Pronunciation of “${text}”`, wide: true, body: `<fieldset style="border:0;padding:0;margin:0"><legend class="help">How should read-aloud say it?</legend>
      <div class="field"><label class="chk"><input type="radio" name="p-mode" value="sub"${mode0 === 'sub' ? ' checked' : ''} data-autofocus>Say instead</label><input class="inp" id="p-alias" type="text" value="${h(o0.sub?.alias || '')}" aria-label="Say instead" placeholder="for example: kilometres per hour"></div>
      <div class="field"><label class="chk"><input type="radio" name="p-mode" value="sayas"${mode0 === 'sayas' ? ' checked' : ''}>Read as</label><select class="sel" id="p-as" aria-label="Read as">${[['characters', 'letter by letter'], ['cardinal', 'a number'], ['ordinal', 'an ordinal (1st, 2nd)'], ['date', 'a date'], ['time', 'a time'], ['telephone', 'a telephone number']].map(([v, t]) => `<option value="${v}"${o0['say-as']?.['interpret-as'] === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label class="chk"><input type="radio" name="p-mode" value="phoneme"${mode0 === 'phoneme' ? ' checked' : ''}>Sounds like</label><span style="display:flex;gap:6px"><input class="inp" id="p-ph" type="text" value="${h(o0.phoneme?.ph || '')}" aria-label="Phonetic spelling"><select class="sel" id="p-alpha" aria-label="Alphabet"><option value="ipa">IPA</option><option value="x-sampa"${o0.phoneme?.alphabet === 'x-sampa' ? ' selected' : ''}>X-SAMPA</option></select></span></div></fieldset>
      ${fld('Speed', `<select class="sel" id="p-rate"><option value="">normal</option>${['x-slow', 'slow', 'medium', 'fast', 'x-fast'].map((v) => `<option${o0.prosody?.rate === v ? ' selected' : ''}>${v}</option>`).join('')}</select>`, '', 'p-rate')}
      ${fld('Pause after', `<select class="sel" id="p-break"><option value="">none</option>${['weak', 'medium', 'strong', 'x-strong'].map((v) => `<option${o0.break?.strength === v ? ' selected' : ''}>${v}</option>`).join('')}</select>`, '', 'p-break')}
      <p id="p-out" class="needed" style="margin:8px 0"></p><button type="button" class="btn" id="p-listen">${I.play}Listen</button> <button type="button" class="btn" id="p-orig">Listen as written</button>
      <p class="help">Stored as data-ssml on the word; the text on screen stays the same. Full SSML is in More options (Alt+Q).</p>`,
    buttons: [{ label: 'OK', act: 'ok', primary: true }, ...(x?.getAttribute('data-ssml') ? [{ label: 'As written', act: 'clear' }] : []), { label: 'Cancel', act: 'cancel' }],
    init: (dl) => { preview(dl); dl.addEventListener('input', () => preview(dl)); dl.addEventListener('change', () => preview(dl)); dl.querySelector('#p-listen').addEventListener('click', () => { const r = preview(dl); S.heard = r.text; speak([{ text: r.text }]); say(`Listening: ${r.text}`); }); dl.querySelector('#p-orig').addEventListener('click', () => { S.heard = text; speak([{ text }]); say(`Listening: ${text}`); }); },
    onAct: (a, dl) => {
      if (a === 'clear') { change(() => x.removeAttribute('data-ssml'), 'Pronunciation removed'); return true; }
      if (a !== 'ok') return true;
      const o = build(dl); if (!Object.keys(o).length) { say('Choose how it is said'); return false; }
      const v = JSON.stringify(o);
      change(() => { if (x) x.setAttribute('data-ssml', v); else { x = spanForSelection(sel0, { 'data-ssml': v }); S.cur = x; S.sel = null; } }, `“${text}” will be read as “${applySsml(text, o).text}”`);
      return true;
    } });
}
/** Review › Do not read aloud…: data-qti-suppress-tts (not hiding). A formula gets it on its wrapping span. */
function noReadTarget(x) { if (x?.namespaceURI === MML) { const w = x.parentNode; if (w.localName === 'span' && w.childNodes.length === 1) return w; const s = el('span'); w.insertBefore(s, x); s.appendChild(x); return s; } return x; }
function openNoRead() {
  const x = S.sel ? null : S.cur; const text = S.sel ? selectedWord() : describe(x); const sel0 = S.sel;
  if (!x && !S.sel) { say('Select something first'); render(); return; }
  const v0 = x?.getAttribute?.('data-qti-suppress-tts') || 'computer-read-aloud';
  openDialog({ title: `Do not read aloud: ${text}`, body: `<p class="help" style="margin-top:0">It stays visible. Use this for things that only confuse when spoken, such as a formula that the sentence already explains.</p>${['computer-read-aloud', 'screen-reader', 'all'].map((v) => `<label class="chk" style="display:flex"><input type="radio" name="nr" value="${v}"${v === v0 ? ' checked' : ''}${v === v0 ? ' data-autofocus' : ''}>${{ 'computer-read-aloud': 'Not by read-aloud (text-to-speech)', 'screen-reader': 'Not by screen readers', all: 'Not at all' }[v]}</label>`).join('')}`,
    buttons: [{ label: 'OK', act: 'ok', primary: true }, ...(x?.getAttribute?.('data-qti-suppress-tts') ? [{ label: 'Read it again', act: 'clear' }] : []), { label: 'Cancel', act: 'cancel' }],
    onAct: (a, dl) => {
      if (a === 'clear') { change(() => x.removeAttribute('data-qti-suppress-tts'), 'It is read aloud again'); return true; }
      if (a !== 'ok') return true;
      const v = dl.querySelector('input[name="nr"]:checked').value;
      change(() => { const t = x ? noReadTarget(x) : spanForSelection(sel0, {}); t.setAttribute('data-qti-suppress-tts', v); S.cur = t; S.sel = null; }, `${text}: not read aloud (${v})`);
      return true;
    } });
}
/** Insert › Materials for the student…: qti-companion-materials-info, in the fixed order. */
const MAT_ORDER = ['qti-calculator', 'qti-rule', 'qti-protractor', 'qti-digital-material', 'qti-physical-material'];
function addMaterial(m) {
  const root = S.doc.documentElement; let cm = q(root, 'qti-companion-materials-info');
  if (!cm) { cm = el('qti-companion-materials-info'); const before = q(root, 'qti-stylesheet') || q(root, 'qti-item-body'); root.insertBefore(cm, before); root.insertBefore(S.doc.createTextNode('\n  '), before); }
  const rank = MAT_ORDER.indexOf(m.localName); const next = [...cm.children].find((c) => MAT_ORDER.indexOf(c.localName) > rank);
  cm.insertBefore(m, next || null);
}
function openMaterials() {
  const st = { kind: 'qti-calculator' };
  const forms = {
    'qti-calculator': () => `${fld('Kind', `<select class="sel" id="m-ct">${['basic', 'standard', 'scientific', 'graphing'].map((v) => `<option>${v}</option>`).join('')}</select>`, '', 'm-ct')}${fld('Description', '<input class="inp" id="m-desc" type="text" value="A basic calculator">', 'Required: says what the calculator can do.', 'm-desc')}`,
    'qti-rule': () => `${fld('Description', '<input class="inp" id="m-desc" type="text" value="A ruler of 30 cm">', '', 'm-desc')}${fld('System', '<select class="sel" id="m-sys"><option value="si">Metric</option><option value="us">US</option></select>', '', 'm-sys')}${fld('Length', '<input class="num" id="m-len" type="text" value="30">', 'In the unit of the large marks.', 'm-len')}${fld('Small marks', '<span style="display:flex;gap:6px"><input class="num" id="m-min" type="text" value="1" aria-label="Small marks"><select class="sel" id="m-minu" aria-label="Unit of small marks">' + ['Millimeter', 'Centimeter', 'Meter', 'Kilometer'].map((u) => `<option>${u}</option>`).join('') + '</select></span>')}${fld('Large marks', '<span style="display:flex;gap:6px"><input class="num" id="m-maj" type="text" value="1" aria-label="Large marks"><select class="sel" id="m-maju" aria-label="Unit of large marks">' + ['Centimeter', 'Meter', 'Kilometer', 'Millimeter'].map((u) => `<option>${u}</option>`).join('') + '</select></span>')}`,
    'qti-protractor': () => `${fld('Description', '<input class="inp" id="m-desc" type="text" value="A protractor">', '', 'm-desc')}${fld('Marks', '<select class="sel" id="m-pu"><option value="us">Degrees (1° and 10°)</option><option value="si">Radians</option></select>', '', 'm-pu')}`,
    'qti-digital-material': () => `${fld('File', `<select class="sel" id="m-file">${PKG.map((f) => `<option>${h(f)}</option>`).join('')}</select>`, '', 'm-file')}${fld('Label', '<input class="inp" id="m-label" type="text" value="Beaufort chart">', '', 'm-label')}`,
    'qti-physical-material': () => fld('What', '<input class="inp" id="m-what" type="text" value="Scrap paper">', '', 'm-what'),
  };
  const cm = q(S.doc.documentElement, 'qti-companion-materials-info');
  const draw = (dl) => { dl.querySelector('#m-form').innerHTML = forms[st.kind](); };
  openDialog({ title: 'Materials for the student', wide: true, body: `<p class="help" style="margin-top:0">What students may use with this item. A player shows them, for example as a calculator button (companion materials).</p>
      ${cm ? `<ul class="plain">${[...cm.children].map((m, i) => `<li>${h(materialName(m))} <button type="button" class="btn small" data-mrm="${i}">Remove</button></li>`).join('')}</ul>` : '<p class="muted">Nothing yet.</p>'}
      ${fld('Add', `<select class="sel" id="m-kind" data-autofocus>${[['qti-calculator', 'Calculator'], ['qti-rule', 'Ruler'], ['qti-protractor', 'Protractor'], ['qti-digital-material', 'Digital material (a file)'], ['qti-physical-material', 'Physical material']].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`, '', 'm-kind')}<div id="m-form"></div>`,
    buttons: [{ label: 'Add', act: 'ok', primary: true }, { label: 'Close', act: 'cancel' }],
    init: (dl) => { draw(dl); dl.querySelector('#m-kind').addEventListener('change', (e) => { st.kind = e.target.value; draw(dl); }); dl.addEventListener('change', (e) => { if (e.target.id !== 'm-sys') return; const u = e.target.value === 'si' ? ['Millimeter', 'Centimeter', 'Meter', 'Kilometer'] : ['Inch', 'Foot', 'Yard', 'Mile']; dl.querySelector('#m-minu').innerHTML = u.map((x) => `<option>${x}</option>`).join(''); dl.querySelector('#m-maju').innerHTML = [...u.slice(1), u[0]].map((x) => `<option>${x}</option>`).join(''); }); dl.addEventListener('click', (e) => { const b = e.target.closest('[data-mrm]'); if (b) { change(() => { const m = q(S.doc.documentElement, 'qti-companion-materials-info'); m.removeChild(m.children[+b.dataset.mrm]); if (!m.children.length) m.parentNode.removeChild(m); }, 'Removed'); dlgAct('cancel'); } }); },
    onAct: (a, dl) => {
      if (a !== 'ok') return true;
      const v = (id) => dl.querySelector('#' + id)?.value.trim();
      let m;
      if (st.kind === 'qti-calculator') { if (!v('m-desc')) { say('A calculator needs a description'); dl.querySelector('#m-desc').focus(); return false; } m = el('qti-calculator', {}, [el('qti-calculator-type', {}, [v('m-ct')]), el('qti-description', {}, [v('m-desc')])]); }
      if (st.kind === 'qti-rule') { const si = v('m-sys') === 'si'; m = el('qti-rule', {}, [el('qti-description', {}, [v('m-desc')]), el(si ? 'qti-rule-system-si' : 'qti-rule-system-us', {}, [el('qti-minimum-length', {}, [v('m-len')]), el('qti-minor-increment', { unit: v('m-minu') }, [v('m-min')]), el('qti-major-increment', { unit: v('m-maju') }, [v('m-maj')])])]); }
      if (st.kind === 'qti-protractor') { const us = v('m-pu') === 'us'; m = el('qti-protractor', {}, [el('qti-description', {}, [v('m-desc')]), us ? el('qti-increment-us', {}, [el('qti-minor-increment', { unit: 'Degree' }, ['1']), el('qti-major-increment', { unit: 'Degree' }, ['10'])]) : el('qti-increment-si', {}, [el('qti-minor-increment', { unit: 'Radian' }, ['0.1']), el('qti-major-increment', { unit: 'Radian' }, ['1'])])]); }
      if (st.kind === 'qti-digital-material') m = el('qti-digital-material', { 'mime-type': mimeOf(v('m-file')), label: v('m-label') }, [el('qti-file-href', {}, [v('m-file')])]);
      if (st.kind === 'qti-physical-material') m = el('qti-physical-material', {}, [v('m-what')]);
      change(() => addMaterial(m), `${materialName(m)} added for the student`);
      return true;
    } });
}
const ARIA = ['activedescendant', 'atomic', 'autocomplete', 'busy', 'checked', 'colcount', 'colindex', 'colspan', 'controls', 'current', 'describedby', 'details', 'disabled', 'errormessage', 'expanded', 'flowto', 'haspopup', 'hidden', 'invalid', 'keyshortcuts', 'label', 'labelledby', 'level', 'live', 'modal', 'multiline', 'multiselectable', 'orientation', 'owns', 'placeholder', 'posinset', 'pressed', 'readonly', 'relevant', 'required', 'roledescription', 'rowcount', 'rowindex', 'rowspan', 'selected', 'setsize', 'sort', 'valuemax', 'valuemin', 'valuenow', 'valuetext'];
function openAria() {
  const x = S.cur; if (!x) return;
  openDialog({ title: `All ARIA attributes — ${describe(x)}`, wide: true, body: `<p class="help" style="margin-top:0">One field per attribute (ADR 0008). Id lists (describedby, labelledby, controls, owns, flowto) must name existing ids (IDREF-01). aria-keyshorts (the name on empty elements) is not offered (ADR 0011). Attributes that QTI does not know on this element go as data-qti-aria-… (shared vocabulary).</p><div style="max-height:360px;overflow:auto"><table class="t" style="width:100%"><tbody>${ARIA.map((a) => `<tr><th scope="row"><label for="aa-${a}" class="mono">aria-${a}</label></th><td><input class="inp" id="aa-${a}" type="text" value="${h(x.getAttribute('aria-' + a) || '')}" data-aa="${a}"></td></tr>`).join('')}<tr><th scope="row"><label for="aa-role" class="mono">role</label></th><td><input class="inp" id="aa-role" type="text" value="${h(x.getAttribute('role') || '')}" data-aa="role"></td></tr></tbody></table></div>`,
    buttons: [{ label: 'OK', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    onAct: (a, dl) => { if (a !== 'ok') return true; change(() => { for (const i of dl.querySelectorAll('[data-aa]')) { const n = i.dataset.aa === 'role' ? 'role' : 'aria-' + i.dataset.aa; if (i.value.trim()) x.setAttribute(n, i.value.trim()); else x.removeAttribute(n); } }, 'ARIA attributes saved'); return true; } });
}
/** Edit › Find (Ctrl+F): selects the first match on the page, so Review commands can use it (keyboard path to a word). */
function openFind() {
  openDialog({ title: 'Find', body: fld('Find', '<input class="inp" id="f-q" type="text" data-autofocus>', 'Selects the text on the page.', 'f-q'), buttons: [{ label: 'Find', act: 'ok', primary: true }, { label: 'Cancel', act: 'cancel' }],
    onAct: (a, dl) => {
      if (a !== 'ok') return true; const qy = dl.querySelector('#f-q').value; if (!qy) return false;
      const tw = S.doc.createTreeWalker(body(), NodeFilter.SHOW_TEXT); let n; let hit = null;
      while ((n = tw.nextNode())) { const i = n.data.toLowerCase().indexOf(qy.toLowerCase()); if (i >= 0) { hit = { node: n, start: i, end: i + qy.length }; break; } }
      if (!hit) { say(`“${qy}” not found`); return false; }
      S.dlg = null; $('#dlgroot').innerHTML = ''; const app = $('#app'); app.inert = false; app.removeAttribute('aria-hidden');
      const re = R.get(hit.node.parentNode); const tn = re.childNodes[[...hit.node.parentNode.childNodes].indexOf(hit.node)];
      const blk = re.closest('.blk'); blk.focus(); const rg = document.createRange(); rg.setStart(tn, hit.start); rg.setEnd(tn, hit.end); const sl = document.getSelection(); sl.removeAllRanges(); sl.addRange(rg);
      S.sel = hit; S.cur = hit.node.parentNode; renderSide(); say(`“${qy}” selected in ${describe(blockOf(hit.node.parentNode))}`); return false;
    } });
}
function openKeys() { openDialog({ title: 'Keyboard shortcuts', body: `<table class="t"><tbody>${[['F6 / Shift+F6', 'Next / previous area'], ['F10', 'Menu'], ['Tab', 'Next block on the page'], ['Ctrl+F', 'Find and select text'], ['Ctrl+Shift+Right', 'Select a word in a paragraph'], ['Alt+F2', 'Alternatives of the block or word'], ['Ctrl+Alt+Space', 'Read aloud'], ['F8', 'Next accessibility problem'], ['Ctrl+Z', 'Undo'], ['Esc', 'Back from the student preview']].map(([k, v]) => `<tr><th scope="row" class="mono">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`, buttons: [{ label: 'Close', act: 'cancel', primary: true }] }); }
function openXml() { openDialog({ title: 'QTI of wind.xml (read-only)', wide: true, body: `<pre class="xml" tabindex="0" style="max-height:440px;overflow:auto;white-space:pre-wrap;font:12px/1.4 var(--qe-font-mono)">${h(xmlString())}</pre>`, buttons: [{ label: 'Close', act: 'cancel', primary: true }] }); }

// ---- Simulate PNP: preview as a student --------------------------------------------------------------------------------------
const PRESETS = [['', 'Choose a profile…'], ['sign+tts', 'Sign language + text-to-speech'], ['glossary', 'Glossary + translation'], ['sr', 'Screen reader'], ['lowvision', 'Long descriptions + emphasis']];
const PRESET_SET = { 'sign+tts': ['sign-language', 'tts'], glossary: ['glossary-on-screen', 'keyword-translation'], sr: ['screen-reader', 'long-description'], lowvision: ['long-description', 'keyword-emphasis'] };
function setPreview(on) { S.preview = on; if (on) { S.pane = 'profile'; S.focusAfter = 'pf-preset'; } else { S.pane = 'props'; S.focusAfter = 'blk-1'; } say(on ? 'Student preview: choose what the student needs' : 'Back to editing'); render(); }
function profilePane() {
  const groups = [['How it is read', [['tts', 'Text-to-speech (computer read-aloud)'], ['screen-reader', 'Screen reader']]], ['Alternative content', SUPPORTS.map((s) => [s[0], s[1]])], ['Other', [['keyword-emphasis', 'Keyword emphasis'], ['calculator-on-screen', 'Calculator on screen']]]];
  return `<p class="help" style="margin-top:0">What would a student with these needs (their PNP) get? Nothing here is saved in the item.</p>
    ${fld('Profile', `<select class="sel" id="pf-preset" data-k="pf-preset" data-preset="1">${PRESETS.map(([v, t]) => `<option value="${v}"${S.preset === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`, '', 'pf-preset')}
    ${groups.map(([g, items]) => `<fieldset class="sec" style="border:0;margin:0;padding:6px 0"><legend style="font-weight:var(--qe-weight-semibold)">${g}</legend><div class="supgrid">${items.map(([k, t]) => `<label class="chk"><input type="checkbox" data-pf="${k}" data-k="pf-${k}"${S.profile.has(k) ? ' checked' : ''}>${h(t)}</label>`).join('')}</div></fieldset>`).join('')}
    ${fld('Translation into', `<select class="sel" id="pf-lang" data-k="pf-lang" data-plang="1">${LANGS.map(([c, n]) => `<option value="${c}"${S.plang === c ? ' selected' : ''}>${n}</option>`).join('')}</select>`, '', 'pf-lang')}
    <h3 style="font-size:var(--qe-fs-m);margin:10px 0 4px">What changes for this student</h3><ul class="changes" id="changes">${changes().map((c) => `<li>${h(c)}</li>`).join('') || '<li class="muted">Nothing: no needs chosen.</li>'}</ul>`;
}
function changes() {
  const P = S.profile; const out = [];
  for (const b of balloons().concat()) for (const s of b.sups) if (P.has(s)) out.push(`${supLabel(s)} for ${b.anchors.map(describe).join(', ')}`);
  if (P.has('tts') || P.has('screen-reader')) { const mode = P.has('tts') ? 'computer-read-aloud' : 'screen-reader'; const segs = speech(body(), mode); for (const s of segs) { if (s.skip && !/decorative/.test(s.skip)) out.push(`${P.has('tts') ? 'Read-aloud' : 'Screen reader'} skips ${s.x.localName === 'span' && !q(s.x, 'math') && s.text.length <= 30 ? '“' + s.text + '”' : describe(s.x)} (${s.skip})`); if (s.note && /said as/.test(s.note)) out.push(`“${plainOf(s.x)}” is read as “${s.text}”`); } }
  if (P.has('keyword-emphasis') && body().querySelector('.qti-keyword-emphasis')) out.push('Keywords are emphasised');
  if (P.has('calculator-on-screen')) { const c = q(S.doc.documentElement, 'qti-companion-materials-info'); const calc = c && q(c, 'qti-calculator'); out.push(calc ? `A ${q(calc, 'qti-calculator-type').textContent} calculator is on screen` : 'No calculator in this item'); }
  return [...new Set(out)];
}
function studentView() {
  const P = S.profile; const cm = q(S.doc.documentElement, 'qti-companion-materials-info');
  const cardFor = (x, sup) => cardOf(catalogFor(x, false), sup);
  const rend = (n) => {
    if (n.nodeType === 3) return h(n.data);
    if (n.nodeType !== 1) return '';
    if (n.namespaceURI === MML) return new XMLSerializer().serializeToString(n);
    if (n.namespaceURI === SSMLNS) return [...n.childNodes].map(rend).join('');
    const kids = [...n.childNodes].map(rend).join('');
    const gl = n.getAttribute('data-catalog-idref') && n.localName === 'span' && (cardFor(n, 'glossary-on-screen') || cardFor(n, 'keyword-translation'));
    if (gl && (P.has('glossary-on-screen') || P.has('keyword-translation'))) {
      const def = P.has('glossary-on-screen') && cardFor(n, 'glossary-on-screen') ? plainOf(q(cardFor(n, 'glossary-on-screen'), 'qti-html-content')) : '';
      const tr = P.has('keyword-translation') && cardFor(n, 'keyword-translation') ? [...cardFor(n, 'keyword-translation').children].find((e) => e.getAttributeNS(XMLNS, 'lang') === S.plang) || [...cardFor(n, 'keyword-translation').children].find((e) => e.getAttribute('default') === 'true') : null;
      return `<button type="button" class="pv-term" aria-expanded="false" data-pvterm="1" data-def="${h([def, tr ? `${langName(tr.getAttributeNS(XMLNS, 'lang'))}: ${tr.textContent.trim()}` : ''].filter(Boolean).join(' — '))}">${kids}</button>`;
    }
    const cls = (n.getAttribute('class') || '').includes('qti-keyword-emphasis') && P.has('keyword-emphasis') ? ' style="font-weight:700"' : '';
    if (n.localName === 'img') return `<img src="${h(n.getAttribute('src'))}" alt="${h(n.getAttribute('alt'))}" width="${n.getAttribute('width')}" height="${n.getAttribute('height')}">`;
    if (n.localName === 'qti-choice-interaction') return `<div class="obj">${kids}</div>`;
    if (n.localName === 'qti-prompt') return `<p class="prompt">${kids}</p>`;
    if (n.localName === 'qti-simple-choice') return `<div class="choice">${kids}</div>`;
    const tag = HTMLOK.includes(n.localName) ? n.localName : 'span';
    return `<${tag}${cls}>${kids}</${tag}>`;
  };
  const extras = (b) => {
    const out = []; const targets = [b, ...b.querySelectorAll('img[data-catalog-idref]')];
    for (const t of targets) { const cat = catalogFor(t, false); if (!cat || t.localName === 'span') continue; for (const card of cat.children) { const s = card.getAttribute('support'); if (!P.has(s)) continue; const f = q(card, 'qti-file-href'); const hc = q(card, 'qti-html-content'); out.push(`<div class="pv-alt"><b>${h(supLabel(s))}</b>${f && /^video/.test(f.getAttribute('mime-type')) ? `<video controls src="${h(f.textContent.trim())}" aria-label="${h(supLabel(s))} of ${h(describe(t))}"></video>` : f ? `<a href="${h(f.textContent.trim())}">${h(f.textContent.trim())}</a>` : ''}${hc ? `<div>${h(plainOf(hc))}</div>` : ''}</div>`); } }
    if (P.has('tts') || P.has('screen-reader')) { const segs = speech(b, P.has('tts') ? 'computer-read-aloud' : 'screen-reader'); const said = segs.filter((s) => !s.skip).map((s) => s.text).join('').replace(/\s+/g, ' ').trim(); if (said && P.has('tts')) out.unshift(`<div class="pv-say"><button type="button" class="btn small" data-pvread="${blocks().indexOf(b)}" data-k="pvread-${blocks().indexOf(b)}" aria-label="Read aloud: ${h(describe(b))}">${I.play}Read aloud</button> <span class="muted">“${h(said.slice(0, 90))}${said.length > 90 ? '…' : ''}”</span></div>`); }
    return out.join('');
  };
  const chips = cm ? [...cm.children].map((m) => (m.localName === 'qti-calculator' && P.has('calculator-on-screen') ? `<button type="button" class="pbtn" data-k="pv-calc" data-act="pvcalc">${I.calc}${h(materialName(m))}</button>` : `<span class="chipm">${h(materialName(m))}</span>`)).join('') : '';
  return `<div class="pv-banner" role="note"><b>Student preview</b><span>${S.profile.size ? h([...S.profile].map((k) => (k === 'tts' ? 'Text-to-speech' : k === 'screen-reader' ? 'Screen reader' : k === 'calculator-on-screen' ? 'Calculator' : k === 'keyword-emphasis' ? 'Keyword emphasis' : supLabel(k))).join(' · ')) : 'No needs chosen'}</span><button type="button" class="btn small" data-act="edit" data-k="pv-back">Back to editing (Esc)</button></div>
    <div class="sheetrow" style="grid-template-columns:minmax(0,720px)"><article class="paper" aria-label="Wind speed, as the student sees it">${chips ? `<div class="mat">${chips}</div>` : ''}${blocks().map((b) => rend(b) + extras(b)).join('')}</article></div>`;
}

// ---- paths -------------------------------------------------------------------------------------------------------------------
function checkPaths() {
  const p1 = S.doc.querySelector('[id="p1"]'); const c1 = p1 && catalogFor(p1, false);
  const p = {
    p1: !!(c1 && cardOf(c1, 'sign-language') && q(cardOf(c1, 'sign-language'), 'qti-file-href')),
    p2: !!(glossaryCatalog('evaporation', false) && cardOf(glossaryCatalog('evaporation', false), 'glossary-on-screen') && body().querySelector('[data-catalog-idref="glossary-evaporation"]')),
    p3: !!([...body().querySelectorAll('[data-ssml]')].some((e) => plainOf(e) === 'km/h') && S.heard),
    p4: !body().querySelector('[data-qte-needs-description]') && body().querySelector('img[src="media/wave.svg"]')?.getAttribute('alt') === '' && !!body().querySelector('[data-qti-suppress-tts] math, span[data-qti-suppress-tts]'),
    p5: !!qall(S.doc, 'qti-calculator').find((c) => q(c, 'qti-calculator-type')?.textContent === 'basic'),
    p6: !!(S.seen.preview6),
  };
  for (const k of Object.keys(p)) $('#' + k)?.classList.toggle('done', !!p[k]);
}

// ---- events ------------------------------------------------------------------------------------------------------------------
function act(a) {
  if (a === 'alt') return openAlternative();
  if (a === 'glossary') return openGlossary();
  if (a === 'translate') return openTranslate();
  if (a === 'pron') return openPronunciation();
  if (a === 'noread') return openNoRead();
  if (a === 'read') return openRead(true);
  if (a === 'listen-cur') return openRead(false);
  if (a === 'speak') { const segs = speech(S.readScope || body()); speak(segs); say(`Reading: ${S.spoke.slice(0, 80)}…`); return; }
  if (a === 'hush') { if ('speechSynthesis' in window) speechSynthesis.cancel(); $$('.reading').forEach((e) => e.classList.remove('reading')); say('Stopped'); return; }
  if (a === 'read-all') { S.readScope = null; render(); return; }
  if (a === 'check') return openPane('check');
  if (a === 'closepane') { S.pane = 'props'; S.preview = false; S.focusAfter = 'ptab-' + S.ptab; render(); return; }
  if (a === 'preview') return setPreview(true);
  if (a === 'edit') return setPreview(false);
  if (a === 'materials') return openMaterials();
  if (a === 'aria-all') return openAria();
  if (a === 'pvcalc') { say('The player would open a basic calculator here'); return; }
}
function onClick(e) {
  const t = e.target.closest('button, [data-x], li[data-i]'); if (!t) { if (S.menu !== null && !e.target.closest('#menubar')) { S.menu = null; renderMenubar(); } return; }
  const d = t.dataset;
  if (t.closest('#dlgroot')) { if (d.dact) dlgAct(d.dact); return; }
  if (d.menu !== undefined) { S.menu === +d.menu ? closeMenu() : openMenu(+d.menu); return; }
  if (d.mi) { const [i, j] = d.mi.split(':').map(Number); const item = MENUS()[i][1][j]; S.menu = null; renderMenubar(); item[1](); return; }
  if (S.menu !== null) { S.menu = null; renderMenubar(); }
  if (d.ptab) { S.ptab = d.ptab; S.pane = 'props'; S.focusAfter = 'ptab-' + d.ptab; render(); return; }
  if (d.pick) { const x = X[+d.x]; if (x) { S.cur = x; S.pane = 'props'; S.ptab = 'a11y'; S.focusAfter = 'ptab-a11y'; say(`${describe(x)} selected`); render(); } return; }
  if (d.fix) { const x = X[+d.x]; return fix(d.fix, x); }
  if (d.editcat) { const anchors = [...body().querySelectorAll(`[data-catalog-idref="${d.editcat}"]`)]; S.cur = anchors[0]; S.sel = null; const c = catalogById(d.editcat); const first = c && c.children[0]?.getAttribute('support'); if (['glossary-on-screen', 'keyword-translation'].includes(first)) { S.sel = null; return openGlossaryEdit(d.editcat); } return openAlternative(first); }
  if (d.gocat) { const a = body().querySelector(`[data-catalog-idref="${d.gocat}"]`); if (a) { select(a); render(); } return; }
  if (d.pvterm) { const open = t.getAttribute('aria-expanded') === 'true'; t.setAttribute('aria-expanded', String(!open)); let pop = t.nextElementSibling?.classList.contains('pv-pop') ? t.nextElementSibling : null; if (open) pop?.remove(); else { pop = document.createElement('span'); pop.className = 'pv-pop'; pop.textContent = t.dataset.def; t.after(pop); say(t.dataset.def); } return; }
  if (d.pvread !== undefined) { const b = blocks()[+d.pvread]; const segs = speech(b, 'computer-read-aloud'); speak(segs); say(`Reading: ${S.spoke}`); S.seen.pvread = S.spoke; checkPaths(); return; }
  if (d.act) return act(d.act);
}
function openGlossaryEdit(id) {
  const cat = catalogById(id); const term = plainOf(body().querySelector(`[data-catalog-idref="${id}"]`) || { textContent: '' });
  const def = cardOf(cat, 'glossary-on-screen'); const n = body().querySelectorAll(`[data-catalog-idref="${id}"]`).length;
  openDialog({ title: `Glossary: ${term}`, body: `${fld('Meaning', `<textarea class="inp" id="ge-def" data-autofocus>${h(def ? plainOf(q(def, 'qti-html-content')) : '')}</textarea>`, `Used in ${n} place${n > 1 ? 's' : ''}.`, 'ge-def')}<p><button type="button" class="btn small" id="ge-tr">Translations…</button></p>`,
    buttons: [{ label: 'OK', act: 'ok', primary: true }, { label: 'Remove from glossary', act: 'remove', danger: true }, { label: 'Cancel', act: 'cancel' }],
    init: (dl) => dl.querySelector('#ge-tr').addEventListener('click', () => { S.dlg = null; $('#dlgroot').innerHTML = ''; $('#app').inert = false; $('#app').removeAttribute('aria-hidden'); S.sel = null; const a = body().querySelector(`[data-catalog-idref="${id}"]`); const tn = a.firstChild; S.sel = { node: tn, start: 0, end: tn.length }; openTranslate(); }),
    onAct: (a, dl) => {
      if (a === 'remove') { change(() => { for (const e of [...body().querySelectorAll(`[data-catalog-idref="${id}"]`)]) { if (e.localName === 'span' && e.attributes.length === 1) { while (e.firstChild) e.parentNode.insertBefore(e.firstChild, e); e.parentNode.removeChild(e); } else e.removeAttribute('data-catalog-idref'); } const ci = cat.parentNode; ci.removeChild(cat); if (!ci.children.length) ci.parentNode.removeChild(ci); body().normalize(); }, `“${term}” removed from the glossary (Ctrl+Z brings it back)`); return true; }
      if (a !== 'ok') return true;
      const v = dl.querySelector('#ge-def').value.trim(); if (!v) { say('Give the meaning'); return false; }
      change(() => setCard(cat, 'glossary-on-screen', (c) => c.appendChild(htmlContent(v))), 'Meaning saved'); return true;
    } });
}
function fix(kind, x) {
  if (kind === 'deco') { change(() => { x.setAttribute('alt', ''); x.removeAttribute('data-qte-needs-description'); }, 'Marked as decorative: screen readers skip it'); S.cur = x; return; }
  if (kind === 'describe') { S.cur = x; S.pane = 'props'; S.ptab = 'a11y'; S.focusAfter = 'a-alt'; render(); return; }
  if (kind === 'unref') { change(() => x.removeAttribute('data-catalog-idref'), 'Reference removed'); return; }
  if (kind === 'pron') { S.cur = x; S.sel = null; return openPronunciation(); }
  if (kind === 'noread-f') { change(() => { const t = noReadTarget(x.namespaceURI === MML ? x : q(x, 'math') || x); t.setAttribute('data-qti-suppress-tts', 'computer-read-aloud'); S.cur = t; }, 'The formula is not read aloud (computer-read-aloud); it stays visible'); return; }
  if (kind === 'alt-spoken') { S.cur = x; return openAlternative('spoken'); }
  if (kind === 'alt') { S.cur = x; return openAlternative(); }
}
function onChange(e) {
  const t = e.target; const d = t.dataset; if (t.closest('#dlgroot')) return; const x = S.cur;
  if (d.preset) { S.preset = t.value; S.profile = new Set(PRESET_SET[t.value] || []); if (t.value === 'sign+tts') S.seen.preview6 = true; say(`Profile: ${t.options[t.selectedIndex].text}. ${changes().length} change${changes().length === 1 ? '' : 's'} for this student.`); later(); return; }
  if (d.pf) { S.preset = ''; t.checked ? S.profile.add(d.pf) : S.profile.delete(d.pf); if (S.profile.has('sign-language') && S.profile.has('tts')) S.seen.preview6 = true; say(`${changes().length} change${changes().length === 1 ? '' : 's'} for this student`); later(); return; }
  if (d.plang) { S.plang = t.value; later(); return; }
  if (!x) return;
  if (d.attr) { change(() => { const v = t.value.trim(); if (d.attr === 'alt') { x.setAttribute('alt', v); if (v) x.removeAttribute('data-qte-needs-description'); return; } const tgt = d.attr === 'data-qti-suppress-tts' ? noReadTarget(x) : x; if (v) tgt.setAttribute(d.attr, v); else tgt.removeAttribute(d.attr); S.cur = tgt; }, ''); return; }
  if (d.deco) { change(() => { if (t.checked) { x.setAttribute('alt', ''); x.removeAttribute('data-qte-needs-description'); } else x.setAttribute('data-qte-needs-description', 'true'); }, t.checked ? 'Marked as decorative' : 'Not decorative: describe it'); return; }
  if (d.bool) { change(() => (t.checked ? x.setAttribute(d.bool, 'true') : x.removeAttribute(d.bool))); return; }
  if (d.class) { change(() => { const c = new Set((x.getAttribute('class') || '').split(/\s+/).filter(Boolean)); t.checked ? c.add(d.class) : c.delete(d.class); if (c.size) x.setAttribute('class', [...c].join(' ')); else x.removeAttribute('class'); }); return; }
}
/** Selection on the page → the XML text node and offsets; the element at the caret becomes current. */
function onSelection() {
  if (S.dlg || S.preview) return;
  const s = document.getSelection(); if (!s.rangeCount) return;
  const r = s.getRangeAt(0); const blk = r.startContainer.parentElement?.closest('#paper .blk'); if (!blk) return;
  const toXml = (n) => { const p = n.nodeType === 3 ? n.parentElement : n; const xe = X[+p.closest('[data-x]').dataset.x]; if (n.nodeType !== 3) return { el: xe }; const i = [...p.childNodes].indexOf(n); return { el: xe, node: xe.childNodes[i] }; };
  const a = toXml(r.startContainer);
  if (!r.collapsed && r.startContainer === r.endContainer && r.startContainer.nodeType === 3 && a.node) { let st = r.startOffset, en = r.endOffset; const d = a.node.data; while (st < en && /\s/.test(d[st])) st++; while (en > st && /\s/.test(d[en - 1])) en--; S.sel = en > st ? { node: a.node, start: st, end: en } : null; }
  else S.sel = null;
  const prev = S.cur; S.cur = a.el;
  if (prev !== S.cur || S.sel) { renderSide(); renderStatus(); }
}
function onFocusIn(e) {
  const blk = e.target.closest?.('#paper .blk'); if (!blk || e.target !== blk) return;
  const x = X[+blk.dataset.x]; const img = blk.querySelector('img');
  const want = img && !blk.isContentEditable ? X[+img.dataset.x] : x;
  if (S.cur !== want && !(S.cur && blockOf(S.cur) === x && blk.isContentEditable)) { S.cur = want; S.sel = null; $$('#paper .blk.cur, #paper img.cur').forEach((n) => n.classList.remove('cur')); blk.classList.add('cur'); if (img && want === X[+img.dataset.x]) img.classList.add('cur'); renderSide(); renderStatus(); }
}
const REGIONS = ['#menubar', '#toolbar', '#docbody', '#side', '#status'];
function onKey(e) {
  const t = e.target; const k = e.key; const ctrl = e.ctrlKey || e.metaKey;
  if (S.dlg) {
    if (k === 'Escape') { e.preventDefault(); dlgAct('cancel'); return; }
    if (k === 'Tab') { const f = $$('#dlgroot button, #dlgroot input, #dlgroot select, #dlgroot textarea, #dlgroot [tabindex="0"]').filter((x) => !x.disabled && x.offsetParent); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } return; }
    if (k === 'Enter' && !t.closest('button') && t.tagName !== 'TEXTAREA' && t.type !== 'checkbox') { e.preventDefault(); dlgAct(S.dlg.buttons.find((b) => b.primary)?.act || 'ok'); }
    return;
  }
  if (k === 'F6') { e.preventDefault(); const i = REGIONS.findIndex((s) => t.closest(s)); for (let j = 1; j <= REGIONS.length; j++) { const r = $(REGIONS[(i + (e.shiftKey ? -j : j) + REGIONS.length * 2) % REGIONS.length]); const f = r?.querySelector('[tabindex="0"], button, input, select'); if (f) { f.focus(); return; } } return; }
  if (k === 'F10') { e.preventDefault(); $('#menubar .mtop').focus(); return; }
  if (k === 'F1') { e.preventDefault(); openKeys(); return; }
  if (k === 'F8') { e.preventDefault(); nextProblem(); return; }
  if (ctrl && (k === 'f' || k === 'F')) { e.preventDefault(); openFind(); return; }
  if (k === 'F2' && e.altKey) { e.preventDefault(); openAlternative(); return; }
  if (ctrl && e.altKey && k === ' ') { e.preventDefault(); openRead(true); return; }
  if (k === 'Escape' && S.preview) { e.preventDefault(); setPreview(false); return; }
  const inField = t.matches?.('input, textarea, select');
  if (ctrl && !inField && (k === 'z' || k === 'Z')) { e.preventDefault(); undo(); return; }
  if (t.closest('#menubar')) {
    const tops = $$('#menubar .mtop'); const ti = t.dataset.menu !== undefined ? +t.dataset.menu : S.menu;
    if (t.classList.contains('mtop')) { if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); const n = (ti + (k === 'ArrowRight' ? 1 : -1) + tops.length) % tops.length; if (S.menu !== null) openMenu(n); else tops[n].focus(); } else if (k === 'ArrowDown' || k === 'Enter' || k === ' ') { e.preventDefault(); openMenu(ti); } else if (k === 'Escape') closeMenu(); return; }
    if (t.classList.contains('mi')) { const mis = $$('#menubar .menu .mi'); const i = mis.indexOf(t); if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); mis[(i + (k === 'ArrowDown' ? 1 : -1) + mis.length) % mis.length].focus(); } else if (k === 'Escape') { e.preventDefault(); closeMenu(); } else if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); openMenu((S.menu + (k === 'ArrowRight' ? 1 : -1) + tops.length) % tops.length); } else if (k === 'Tab') closeMenu(false); return; }
    return;
  }
  if (t.closest('#toolbar') && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(k)) { e.preventDefault(); const bs = $$('#toolbar .tbtn'); let i = bs.indexOf(t); i = k === 'Home' ? 0 : k === 'End' ? bs.length - 1 : (i + (k === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length; bs.forEach((b) => { b.tabIndex = -1; }); bs[i].tabIndex = 0; bs[i].focus(); S.tbFocus = bs[i].dataset.k; return; }
  if (t.getAttribute('role') === 'tab' && ['ArrowRight', 'ArrowLeft'].includes(k)) { e.preventDefault(); const tabs = $$('[role="tab"]', t.parentElement); const i = (tabs.indexOf(t) + (k === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length; tabs[i].click(); return; }
  // the text of the item is edited in step 2: block typing here, keep moving and selecting
  if (t.isContentEditable && !ctrl && !e.altKey && (k.length === 1 || k === 'Enter' || k === 'Backspace' || k === 'Delete')) { e.preventDefault(); if (!S.seen.typing) { S.seen.typing = true; say('Text is edited as in step 2; here you add accessibility (Review)'); } return; }
}

function start() {
  load(SAMPLE);
  const app = document.getElementById('app');
  app.addEventListener('click', onClick); document.addEventListener('click', (e) => { if (e.target.closest('#dlgroot')) onClick(e); });
  document.addEventListener('keydown', onKey); app.addEventListener('change', onChange); app.addEventListener('focusin', onFocusIn);
  app.addEventListener('beforeinput', (e) => { if (e.target.isContentEditable) e.preventDefault(); });
  document.addEventListener('selectionchange', onSelection);
  window.addEventListener('resize', placeBalloons);
  window.qte = { S, xml: xmlString, speech: (sel) => speech(sel ? S.doc.querySelector(sel) : body()).map((s) => (s.skip ? `[${s.skip}]` : s.text)).join('|'), issues: () => issues().map((i) => `${i.sev}:${i.rule}`), changes };
  S.cur = blocks()[1];
  render();
}
start();
