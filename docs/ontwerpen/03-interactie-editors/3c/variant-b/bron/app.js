// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ico = (id, cls = 'i') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let liveT;
function say(msg) { const l = $('#live'); l.textContent = ''; clearTimeout(liveT); liveT = setTimeout(() => { l.textContent = msg; }, 30); $('#sb-msg').textContent = msg; }

// ---------- package media (stand-ins) ----------
const SVGH = (w, h, b) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${b}</svg>`;
const INK = '#5b544c';
const PICS = {
  floorplan: { file: 'floor-plan.svg', w: 400, h: 260, svg: SVGH(400, 260, `<rect width="400" height="260" fill="#fff"/><g fill="none" stroke="${INK}" stroke-width="4"><rect x="20" y="20" width="360" height="220"/><path d="M180 20v90M180 150v90M20 130h110M230 130h150"/></g><g fill="none" stroke="${INK}" stroke-width="1.5"><path d="M130 130a20 20 0 0 1 20 -20M180 110a20 20 0 0 1 20 20"/></g><g font-family="sans-serif" font-size="13" fill="${INK}"><text x="60" y="80">Kitchen</text><text x="250" y="80">Living room</text><text x="60" y="190">Bedroom</text><text x="260" y="190">Bathroom</text></g><path d="M20 200h-12M20 220h-12" stroke="${INK}" stroke-width="2"/><text x="24" y="254" font-family="sans-serif" font-size="11" fill="${INK}">Front door</text>`) },
  street: { file: 'street-map.svg', w: 400, h: 260, svg: SVGH(400, 260, `<rect width="400" height="260" fill="#f1efe8"/><path d="M0 120h400M200 0v260" stroke="#fff" stroke-width="22"/><rect x="40" y="30" width="100" height="60" fill="#d8d2c2"/><rect x="250" y="160" width="110" height="70" fill="#cbd9c4"/><text x="258" y="200" font-family="sans-serif" font-size="12" fill="${INK}">Park</text>`) },
};
const picURL = (k) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(PICS[k].svg);
const AUDIO = [{ file: 'interview-baker.mp3', kind: 'audio', len: '1:48', mime: 'audio/mpeg' }, { file: 'market-sounds.mp3', kind: 'audio', len: '0:40', mime: 'audio/mpeg' }, { file: 'tram-ride.mp4', kind: 'video', len: '2:10', mime: 'video/mp4' }];
const VTT = [{ file: 'interview-baker.en.vtt', lang: 'en' }, { file: 'interview-baker.nl.vtt', lang: 'nl' }];
const FILETYPES = [
  ['application/pdf', 'PDF document'], ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Word document (.docx)'],
  ['application/vnd.oasis.opendocument.text', 'OpenDocument text (.odt)'], ['image/png', 'PNG picture'], ['image/jpeg', 'JPEG photo'],
  ['audio/mpeg', 'MP3 audio'], ['video/mp4', 'MP4 video'],
];
const typeName = (m) => (FILETYPES.find((t) => t[0] === m) || [m, m])[1];

// ---------- the imported PCI item (document 3), kept as a DOM so nothing is lost ----------
const PCI_XML = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="saving-up" title="Saving up" adaptive="false" time-dependent="false" xml:lang="en">
  <!-- Imported from the 2025 maths bank. The grid module belongs to the maths team. -->
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer">
    <qti-correct-response>
      <qti-value>9</qti-value>
    </qti-correct-response>
  </qti-response-declaration>
  <qti-response-declaration identifier="OLD_RESPONSE" cardinality="single" base-type="string"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
    <qti-default-value>
      <qti-value>0</qti-value>
    </qti-default-value>
  </qti-outcome-declaration>
  <qti-template-declaration identifier="SQUARE_VALUE" cardinality="single" base-type="integer">
    <qti-default-value>
      <qti-value>5</qti-value>
    </qti-default-value>
  </qti-template-declaration>
  <qti-item-body>
    <p>Mary saves $5 every week. Each square in the grid stands for $5.</p>
    <qti-portable-custom-interaction response-identifier="RESPONSE" custom-interaction-type-identifier="urn:fdc:example.org:2026:pci:fraction-grid" data-rows="3" data-columns="2" data-square-size="60" data-selected-color="green" data-show-controls="false">
      <qti-prompt>Shade the squares Mary needs for a present of $45.</qti-prompt>
      <qti-interaction-modules primary-configuration="modules/module_resolution.js" secondary-configuration="modules/fallback_module_resolution.js">
        <qti-interaction-module id="fractionGrid" primary-path="modules/fraction-grid.js" fallback-path="modules/fraction-grid.min.js"/>
        <qti-interaction-module id="drawlib" primary-path="https://cdn.example.org/drawlib/2.1/drawlib"/>
      </qti-interaction-modules>
      <qti-interaction-markup>
        <div class="grid-holder">
          <p>Click a square to shade it. Click again to clear it.</p>
        </div>
      </qti-interaction-markup>
      <qti-template-variable template-identifier="SQUARE_VALUE"/>
      <qti-context-variable identifier="QTI_CONTEXT"/>
      <qti-stylesheet href="modules/fraction-grid.css" type="text/css"/>
    </qti-portable-custom-interaction>
    <p>An older version of this question, kept for reference:</p>
    <qti-custom-interaction response-identifier="OLD_RESPONSE">
      <legacy:grid xmlns:legacy="urn:example:legacy-player" movie="media/old-grid.swf" width="300" height="200"/>
    </qti-custom-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>
`;
const PKG_FILES = ['modules/module_resolution.js', 'modules/fallback_module_resolution.js', 'modules/fraction-grid.js', 'modules/fraction-grid.min.js', 'modules/fraction-grid.css'];
const XML_DECL = '<?xml version="1.0" encoding="UTF-8"?>\n';
const serialize = (dom) => XML_DECL + new XMLSerializer().serializeToString(dom.documentElement) + '\n';

// ---------- state ----------
let S, UNDO = [];
function initState() {
  const dom = new DOMParser().parseFromString(PCI_XML, 'application/xml');
  S = {
    docs: [
      { id: 'd1', title: 'Our neighbourhood', ident: 'our-neighbourhood', blocks: [
        { t: 'h', text: 'Our neighbourhood' },
        { t: 'p', text: 'This project item collects what you found out about your street.' },
        { t: 'p', text: 'Use the questions below. Take your time.', cursor: true },
      ] },
      { id: 'd2', title: 'Capitals (adaptive)', ident: 'capitals', adaptive: false, blocks: [
        { t: 'h', text: 'Capitals of Europe' },
        { t: 'choice', prompt: 'Which city is the capital of Portugal?', answers: ['Porto', 'Lisbon', 'Faro', 'Coimbra'], correct: 1 },
        { t: 'p', text: 'Not sure? ', cursor: true },
      ] },
      { id: 'd3', title: 'Saving up (imported)', ident: 'saving-up', kind: 'xml', dom, savedXML: PCI_XML, roundTrip: serialize(dom) === PCI_XML },
    ],
    cur: 0, sel: null, editing: null, pop: null, trying: null, tr: null, view: 'page', done: {}, menu: null, markupEdit: false,
  };
  UNDO = [];
}
const D = () => S.docs[S.cur];
const objs = (d = D()) => (d.blocks || []).filter((b) => b.t === 'obj').map((b) => b.o).concat((d.blocks || []).filter((b) => b.ea).map((b) => b.ea));
const findObj = (id) => objs().find((o) => o.id === id);
function snap() { UNDO.push(JSON.stringify(S.docs.map((d) => d.kind === 'xml' ? { xml: serialize(d.dom) } : d))); if (UNDO.length > 80) UNDO.shift(); }
function undo() {
  const s = UNDO.pop(); if (!s) { say('Nothing to undo.'); return; }
  const arr = JSON.parse(s);
  S.docs = S.docs.map((d, i) => d.kind === 'xml' ? Object.assign(d, { dom: new DOMParser().parseFromString(arr[i].xml, 'application/xml') }) : arr[i]);
  render(); say('Undone.');
}
let nid = 0;
function respName(d) { const used = new Set(objs(d).map((o) => o.rid)); if (!used.has('RESPONSE')) return 'RESPONSE'; let n = 2; while (used.has('RESPONSE_' + n)) n++; return 'RESPONSE_' + n; }

const T = {
  slider: { name: 'Slider', long: 'Slider', role: 'slider question', qti: 'qti-slider-interaction', icon: 'i-slider', help: 'Students choose a number by moving a slider.' },
  media: { name: 'Audio or video', long: 'Audio or video', role: 'media', qti: 'qti-media-interaction', icon: 'i-media', help: 'Students listen or watch; the item counts how often.' },
  drawing: { name: 'Draw on a picture', long: 'Drawing', role: 'drawing question', qti: 'qti-drawing-interaction', icon: 'i-pen', help: 'Students draw on a picture; a person scores it.' },
  upload: { name: 'Upload a file', long: 'File upload', role: 'file upload question', qti: 'qti-upload-interaction', icon: 'i-upload', help: 'Students hand in a file; a person scores it.' },
  ea: { name: 'Button: hint or finish', long: 'Hint button', role: 'end attempt button', qti: 'qti-end-attempt-interaction', icon: 'i-button', help: 'A button in the text, e.g. “Show hint”.' },
  pci: { name: 'Custom question (PCI)…', long: 'Custom question (PCI)', role: 'portable custom interaction', qti: 'qti-portable-custom-interaction', icon: 'i-box', help: 'A question type from a module in the package.' },
};
function newObj(type, d) {
  const o = { id: 'o' + (++nid), type, rid: respName(d), prompt: '', idAttr: '', extraClass: '', data: '' };
  if (type === 'slider') Object.assign(o, { lo: 0, hi: 10, step: 1, stepLabel: false, orient: 'horizontal', reverse: false, val: 0, key: null, tol: 0, score: { who: 'auto', points: 1, instr: '' } });
  if (type === 'media') Object.assign(o, { file: null, kind: 'audio', mime: '', tracks: [], autostart: false, minPlays: 0, maxPlays: 0, loop: false, coords: '', w: 320, h: 180, score: { who: 'none', points: 1, instr: '' } });
  if (type === 'drawing') Object.assign(o, { pic: null, score: { who: 'person', points: 2, instr: '' } });
  if (type === 'upload') Object.assign(o, { types: ['application/pdf'], other: '', score: { who: 'person', points: 1, instr: '' } });
  if (type === 'ea') Object.assign(o, { rid: 'HINTREQUEST', title: 'Show hint', count: false, action: 'hint', hint: '', retry: true });
  return o;
}

// ---------- what it yields, who scores ----------
const WHO = { auto: ['i-auto', 'scored automatically'], person: ['i-person', 'scored by a person'], system: ['i-plug', 'scored by another system'], none: ['i-close', 'not scored'] };
function yieldText(o) {
  switch (o.type) {
    case 'slider': return `one ${sliderBase(o) === 'integer' ? 'whole number' : 'number'} from ${o.lo} to ${o.hi}`;
    case 'media': return 'how many times they played it';
    case 'drawing': return `their drawing, as a picture file (${o.pic ? 'same format as the background' : 'no background yet'})`;
    case 'upload': return `one file: ${o.types.length ? o.types.map(typeName).join(', ') : 'any type'}${o.other ? ', ' + o.other : ''}`;
    case 'ea': return 'whether they pressed the button (yes/no)';
  }
  return '';
}
function scoreText(o) {
  if (o.type === 'ea') return o.action === 'hint' ? 'shows the hint; not scored' : 'ends the attempt; not scored';
  const s = o.score; const [, t] = WHO[s.who];
  if (s.who === 'auto') return o.type === 'slider' ? (o.key == null ? '<span class="warn-t">no correct value yet</span>' : `${t} · correct ${o.key}${o.tol ? ' ± ' + o.tol : ''} · ${s.points} point`) : t;
  if (s.who === 'person' || s.who === 'system') return `${t} · up to ${s.points} point${s.points === 1 ? '' : 's'}${s.who === 'person' && !s.instr.trim() ? ' · <span class="warn-t">no scorer instructions yet</span>' : ''}`;
  return t;
}
const sliderBase = (o) => [o.lo, o.hi, o.step].every((v) => Number.isInteger(+v)) ? 'integer' : 'float';
const plain = (h) => h.replace(/<[^>]+>/g, '');
function objLabel(o) { return `${T[o.type].long}. ${o.prompt || ''} Students hand in ${yieldText(o)}; ${plain(scoreText(o))}.`; }

// ---------- problems ----------
function problems(d = D()) {
  const out = [];
  if (d.kind === 'xml') {
    const pci = d.dom.getElementsByTagName('qti-portable-custom-interaction')[0];
    if (pci) {
      if (!pci.hasAttribute('module') && !pci.getElementsByTagName('qti-interaction-modules').length) out.push({ sev: 'e', rule: 'PCI-03', text: 'Custom question has no module and no module list.' });
      [...pci.getElementsByTagName('qti-template-variable')].forEach((v) => { const id = v.getAttribute('template-identifier'); if (![...d.dom.getElementsByTagName('qti-template-declaration')].some((t) => t.getAttribute('identifier') === id)) out.push({ sev: 'e', rule: 'PCI-02', text: `Custom question passes template variable ${id}, which the item does not declare.` }); });
      [...pci.getElementsByTagName('qti-interaction-module')].forEach((m) => { const p = m.getAttribute('primary-path') || ''; if (/^https?:/.test(p)) out.push({ sev: 'n', rule: 'note', text: `Module “${m.getAttribute('id')}” loads from the internet (${p}). Delivery systems may block it; put a copy in the package if you can.` }); else if (p && !PKG_FILES.includes(p.endsWith('.js') ? p : p + '.js')) out.push({ sev: 'w', rule: 'note', text: `Module file ${p} is not in the package.` }); });
      if (pci.getElementsByTagName('qti-interaction-modules')[0]?.hasAttribute('fallback-configuration')) out.push({ sev: 'e', rule: 'ADR 0010', text: 'fallback-configuration is not valid QTI; convert it to secondary-configuration.' });
    }
    out.push({ sev: 'n', rule: 'note', text: 'Old custom question (qti-custom-interaction): kept exactly as imported; it cannot be edited or tried here.' });
    return out;
  }
  objs(d).forEach((o) => {
    const nm = T[o.type].long;
    if (o.type === 'slider') {
      if (o.score.who === 'auto' && o.key == null) out.push({ sev: 'w', rule: 'AUTH-01', text: `${nm}: no correct value yet.`, o });
      if (o.hi < o.lo) out.push({ sev: 'e', rule: 'MINMAX-05', text: `${nm}: “to” is lower than “from”.`, o });
    }
    if (o.type === 'media') { if (!o.file) out.push({ sev: 'e', rule: 'media', text: `${nm}: no audio or video chosen yet.`, o }); if (o.kind === 'video' && !o.tracks.some((t) => t.kind === 'captions' || t.kind === 'subtitles')) out.push({ sev: 'w', rule: 'a11y', text: `${nm}: a video without captions; deaf students miss the sound.`, o }); if (o.kind === 'audio' && !o.tracks.length) out.push({ sev: 'w', rule: 'a11y', text: `${nm}: audio without captions or a transcript.`, o }); if (o.maxPlays && o.minPlays > o.maxPlays) out.push({ sev: 'e', rule: 'MINMAX-04', text: `${nm}: must play more often than allowed.`, o }); }
    if (o.type === 'drawing' && o.pic && !o.pic.alt) out.push({ sev: 'e', rule: 'ALT-01', text: `${nm}: background is not described yet.`, o });
    if (o.type === 'ea' && !o.title.trim()) out.push({ sev: 'e', rule: 'title', text: 'Hint button has no text.', o });
    if (o.type === 'ea' && o.action === 'hint' && !o.hint.trim()) out.push({ sev: 'w', rule: 'AUTH-08', text: 'Hint button: the hint is empty.', o });
    if (o.score && o.score.who === 'person' && !o.score.instr.trim()) out.push({ sev: 'w', rule: 'SCORER (proposal)', text: `${nm}: scored by a person, but there are no instructions for the scorer.`, o });
  });
  return out;
}
function renderProblems() {
  const ps = problems();
  const e = ps.filter((p) => p.sev === 'e').length, w = ps.filter((p) => p.sev === 'w').length;
  $('#sb-probs').innerHTML = !e && !w ? `<span class="sev-ok">${ico('i-ok')} No problems</span>` : `${e ? `<span class="sev-e">${ico('i-error')} ${e} error${e === 1 ? '' : 's'}</span>` : ''} ${w ? `<span class="sev-w">${ico('i-warn')} ${w} warning${w === 1 ? '' : 's'}</span>` : ''}`;
  $('#problems').innerHTML = ps.map((p, k) => `<li tabindex="-1"><span class="sev ${p.sev === 'e' ? 'sev-e' : p.sev === 'w' ? 'sev-w' : 'muted'}">${p.sev === 'e' ? ico('i-error') + ' Error' : p.sev === 'w' ? ico('i-warn') + ' Warning' : '○ Note'}</span><span>${esc(p.text)} <span class="qn">${esc(p.rule)}</span></span>${p.o ? `<button class="btn link" type="button" data-prob="${k}">Go to it</button>` : '<span></span>'}</li>`).join('') || '<li><span class="sev sev-ok">✓</span><span>No problems in this item.</span><span></span></li>';
  $$('#problems [data-prob]').forEach((b) => b.onclick = () => { const o = ps[+b.dataset.prob].o; selectObj(o.id, true); });
}

// ---------- sheet ----------
function yieldLine(o, extra = '') {
  const [ic] = o.type === 'ea' ? ['i-button'] : WHO[o.score.who];
  return `<div class="yield"><span>Students hand in: <b>${esc(yieldText(o))}</b></span><span class="who">${ico(ic)}${scoreText(o)}</span><span class="grow"></span>${extra}</div>`;
}
function scorerNote(o) { return o.score && o.score.who === 'person' && o.score.instr.trim() ? `<div class="scorer"><span class="lbl">For the scorer (not shown to students)</span>${esc(o.score.instr)}</div>` : ''; }
function sliderHTML(o, trying) {
  const span = Math.max(1e-9, o.hi - o.lo); const pos = (v) => ((o.reverse ? o.hi - v : v - o.lo) / span) * 100;
  const v = trying ? S.tr.val : o.val;
  const nt = Math.round(span / o.step); let ticks = '';
  if (nt <= 40) for (let i = 0; i <= nt; i++) ticks += `<span class="sl-tick" style="left:${(i / nt) * 100}%" aria-hidden="true"></span>`;
  const band = !trying && o.key != null && o.tol ? `<span class="sl-band" style="left:${Math.min(pos(o.key - o.tol), pos(o.key + o.tol))}%;width:${Math.abs(pos(o.key + o.tol) - pos(o.key - o.tol))}%" aria-hidden="true"></span>` : '';
  const key = !trying && o.key != null ? `<span class="sl-key" style="left:${pos(o.key)}%" aria-hidden="true"></span>` : '';
  const ok = !trying && o.key === o.val;
  return `<div class="sl"><div class="sl-track"><span class="sl-rail"></span>${band}${ticks}${key}<span class="sl-thumb${ok ? ' ok' : ''}" role="slider" tabindex="0" id="thumb-${o.id}" data-thumb="${o.id}" aria-valuemin="${o.lo}" aria-valuemax="${o.hi}" aria-valuenow="${v}" aria-orientation="${o.orient}" aria-label="${trying ? 'Your answer' : 'Slider value, ' + (o.key == null ? 'no correct value yet' : 'correct value ' + o.key)}" style="left:${pos(v)}%"></span></div>
    <div class="sl-labels" aria-hidden="true"><span>${o.reverse ? o.hi : o.lo}</span>${o.stepLabel ? `<span>step ${o.step}</span>` : ''}<span>${o.reverse ? o.lo : o.hi}</span></div>
    <div class="sl-row"><span>Value <span class="sl-val" id="slval-${o.id}">${v}</span></span>${trying ? '' : `<button class="kbtn" type="button" id="setkey-${o.id}" data-setkey="${o.id}" aria-pressed="${ok}" aria-label="Mark correct, value ${o.val}">${ico('i-check')}${ok ? 'Correct value' : 'Mark correct'}</button><span class="muted" style="font:var(--qe-fs-s) var(--qe-font-ui)">${o.key == null ? 'Move the slider to the right value, then Mark correct (Ctrl+Enter).' : `Correct: <b class="ok-t">${o.key}</b>${o.tol ? ` · also accepts ${o.key - o.tol} to ${o.key + o.tol}` : ''}`}</span>`}</div></div>`;
}
function objHTML(o) {
  const sel = S.sel === o.id; const trying = S.trying === o.id;
  const pr = problems().filter((p) => p.o === o && p.sev !== 'n');
  const flag = pr.length ? `<span class="flag${pr.some((p) => p.sev === 'e') ? ' err' : ''}" aria-hidden="true">${ico(pr.some((p) => p.sev === 'e') ? 'i-error' : 'i-warn')}${esc(pr[0].text.replace(/^[^:]+: /, ''))}</span>` : '';
  let body = '';
  if (o.type === 'slider') body = sliderHTML(o, trying);
  if (o.type === 'media') body = o.file ? `<div class="mplayer" aria-hidden="true"><span class="pb">${ico('i-play')}</span><span>${trying ? `${S.tr.plays} play${S.tr.plays === 1 ? '' : 's'}` : '0:00'} / ${o.len}</span><span class="bar"><span style="width:${trying ? Math.min(100, S.tr.plays * 50) : 0}%"></span></span>${o.tracks.length ? '<span class="cc">CC</span>' : ''}</div>
      <p class="mfacts">${o.kind === 'video' ? 'Video' : 'Audio'}: ${esc(o.file)} · ${o.maxPlays ? `at most ${o.maxPlays} plays` : 'any number of plays'}${o.minPlays ? ` · at least ${o.minPlays}` : ''} · ${o.autostart ? 'starts by itself' : 'starts when the student presses play'}${o.loop ? ' · repeats' : ''} · ${o.tracks.length ? 'captions: ' + o.tracks.map((t) => t.label || t.srclang).join(', ') : 'no captions'}</p>` : '<p class="mfacts warn-t">No audio or video chosen yet.</p>';
  if (o.type === 'drawing') body = o.pic ? `<div class="drawbox"><img src="${picURL(o.pic.key)}" alt="" width="${o.pic.w}" height="${o.pic.h}">${trying ? `<svg id="drawsvg" viewBox="0 0 ${o.pic.w} ${o.pic.h}" width="${o.pic.w}" height="${o.pic.h}" style="position:absolute;inset:0;cursor:crosshair" role="img" aria-label="Your drawing"><path d="${S.tr.path}" fill="none" stroke="#b5463b" stroke-width="3"/></svg>` : `<span class="pen" aria-hidden="true">${ico('i-pen')} Students draw here</span>`}</div>` : '';
  if (o.type === 'upload') body = `<div class="drop">${ico('i-upload')} <b>Choose a file</b> or drop it here<div class="typechips" aria-hidden="true">${(o.types.length ? o.types.map(typeName) : ['any file']).concat(o.other ? [o.other] : []).map((t) => `<span>${esc(t)}</span>`).join('')}</div>${trying ? `<div style="margin-top:6px">${S.tr.file ? `Handed in: <b>${esc(S.tr.file)}</b>` : ''}</div>` : ''}</div>`;
  let tryb = '';
  if (trying) {
    const btns = { slider: '<button class="btn" type="button" id="try-check">Check answer</button><button class="btn" type="button" id="try-fill">Fill in the correct answer</button>', media: '<button class="btn" type="button" id="try-play">Play</button>', drawing: '<button class="btn" type="button" id="try-scrib">Draw a line (keyboard)</button>', upload: '<button class="btn" type="button" data-upf="report.pdf">Hand in report.pdf</button><button class="btn" type="button" data-upf="essay.docx">Hand in essay.docx</button>' }[o.type];
    tryb = `<div class="trybar" role="group" aria-label="Try it"><b>Trying as a student</b>${btns}<button class="btn" type="button" id="try-back">Back to editing</button><span class="res" id="try-res" role="status">${esc(S.tr.res)}</span></div>`;
  }
  const isC = o.type === 'media';
  return `<div class="obj${sel ? ' is-sel' : ''}${trying ? ' try' : ''}" contenteditable="false" tabindex="0" role="group" aria-roledescription="${T[o.type].role}" aria-label="${esc(objLabel(o))}" data-obj="${o.id}">
    <span class="otab" aria-hidden="true">${ico(T[o.type].icon)}${T[o.type].long}${trying ? ' · trying as a student' : ''}</span>${flag}
    <p class="prompt ph" contenteditable="true" data-prompt="${o.id}" aria-label="Question text" data-ph="Question or instruction (optional prompt)">${esc(o.prompt)}</p>
    ${body}${scorerNote(o)}${tryb}
    ${yieldLine(o, `${isC ? `<button class="kbtn" type="button" tabindex="-1" data-edit="${o.id}">Settings</button>` : ''}<button class="kbtn" type="button" tabindex="-1" data-try="${o.id}">${ico('i-play')}${trying ? 'Back to editing' : 'Try it'}</button>`)}</div>`;
}
function renderSheet() {
  const d = D(), pg = $('#page');
  pg.setAttribute('contenteditable', d.kind === 'xml' ? 'false' : 'true');
  if (d.kind === 'xml') { pg.innerHTML = renderXmlDoc(d); bindSheetXml(d); return; }
  pg.innerHTML = d.blocks.map((b, bi) => {
    if (b.t === 'h') return `<h2>${esc(b.text)}</h2>`;
    if (b.t === 'p') {
      const chip = b.ea ? ` <span class="eachip${S.sel === b.ea.id ? ' is-sel' : ''}" contenteditable="false" tabindex="0" role="button" aria-haspopup="dialog" data-ea="${b.ea.id}" aria-label="Hint button “${esc(b.ea.title)}”. ${b.ea.count ? 'Counts as an attempt' : 'Does not count as an attempt'}. Enter for its settings.">${ico('i-button')}${esc(b.ea.title || 'Button')}</span>` : '';
      const fb = b.ea && b.ea.action === 'hint' ? `<div class="fbblock" contenteditable="false"><span class="ftag">Feedback · shown after “${esc(b.ea.title)}” is pressed${d.adaptive ? ' · students can answer again' : ''}</span>${b.ea.hint ? esc(b.ea.hint) : '<span class="warn-t">Type the hint in the button settings.</span>'}</div>` : '';
      return `<p data-bi="${bi}" class="${b.cursor ? 'cursorp' : ''}">${esc(b.text)}${chip}</p>${fb}`;
    }
    if (b.t === 'choice') return `<div class="staticq" contenteditable="false"><span class="otab" aria-hidden="true">${ico('i-choice')}Multiple choice</span><p class="prompt">${esc(b.prompt)}</p><ol>${b.answers.map((a, i) => `<li><span class="ctl" aria-hidden="true"></span>${esc(a)}${i === b.correct ? ' <span class="ok-t" style="font:var(--qe-fs-s) var(--qe-font-ui)">✓ correct</span>' : ''}</li>`).join('')}</ol><div class="ofoot"><span class="sum">Made in step 3a · 1 correct · students pick one</span></div></div>`;
    return objHTML(b.o);
  }).join('');
  bindSheet();
}
function bindSheet() {
  const pg = $('#page');
  $$('.obj[data-obj]', pg).forEach((el) => {
    const id = el.dataset.obj, o = findObj(id);
    el.onclick = (e) => { if (e.target.closest('button, .sl-thumb, #drawsvg, [data-prompt]')) { if (S.sel !== id) { S.sel = id; renderCtx(); renderProps(); } return; } selectObj(id); };
    el.onfocus = (e) => { if (e.target === el && S.sel !== id) { S.sel = id; renderCtx(); renderProps(); $$('.obj', pg).forEach((x) => x.classList.toggle('is-sel', x === el)); } };
    el.onkeydown = (e) => {
      if (e.target !== el) return;
      if (e.key === 'Enter') { e.preventDefault(); enterObj(o); }
    };
  });
  $$('[data-prompt]', pg).forEach((p) => { p.oninput = () => { const o = findObj(p.dataset.prompt); if (!p._s) { snap(); p._s = 1; } o.prompt = p.textContent; renderProblems(); }; p.onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); p.closest('.obj').focus(); } }; });
  $$('[data-try]', pg).forEach((b) => b.onclick = () => toggleTry(b.dataset.try));
  $$('[data-edit]', pg).forEach((b) => b.onclick = () => enterObj(findObj(b.dataset.edit)));
  $$('[data-setkey]', pg).forEach((b) => { b.onclick = () => setSliderKey(findObj(b.dataset.setkey), 'btn'); });
  $$('.sl-thumb', pg).forEach((t) => bindThumb(t, findObj(t.dataset.thumb)));
  $$('.eachip', pg).forEach((c) => {
    c.onclick = () => { S.sel = c.dataset.ea; openEaPop(findObj(c.dataset.ea)); };
    c.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); S.sel = c.dataset.ea; openEaPop(findObj(c.dataset.ea)); } };
    c.onfocus = () => { if (S.sel !== c.dataset.ea) { S.sel = c.dataset.ea; renderCtx(); renderProps(); c.classList.add('is-sel'); say(c.getAttribute('aria-label')); } };
  });
  $$('p[data-bi]', pg).forEach((p) => p.addEventListener('click', (e) => { if (e.target.closest('.eachip')) return; D().blocks.forEach((b, i) => b.cursor = i === +p.dataset.bi); $$('p[data-bi]', pg).forEach((x) => x.classList.toggle('cursorp', x === p)); }));
  if (S.trying) bindTry(findObj(S.trying));
}
function selectObj(id, focus = true) { S.sel = id; render(); const el = $(`.obj[data-obj="${id}"]`) || $(`.eachip[data-ea="${id}"]`); if (focus && el) el.focus(); }
function enterObj(o) {
  if (o.type === 'media') { S.sel = o.id; render(); const f = $('#pp-file'); if (f) f.focus(); say('Media settings in Properties. Esc returns to the object.'); return; }
  if (o.type === 'slider') { const t = $(`#thumb-${o.id}`); t && t.focus(); say('On the slider: arrows move it by the step, Ctrl+Enter marks the value correct.'); return; }
  if (o.type === 'drawing' || o.type === 'upload') { S.sel = o.id; render(); const f = $(o.type === 'drawing' ? '#pp-alt' : '#pp-t-0'); f && f.focus(); return; }
}

// ---------- slider ----------
function bindThumb(t, o) {
  const trying = S.trying === o.id;
  const setV = (v, announce) => {
    v = clamp(Math.round((v - o.lo) / o.step) * o.step + o.lo, Math.min(o.lo, o.hi), o.hi); v = +v.toFixed(6);
    if (trying) { S.tr.val = v; } else o.val = v;
    renderSheet(); const n = $(`#thumb-${o.id}`); n && n.focus();
    if (announce) say(`${v}${!trying && o.key === v ? ', the correct value' : ''}`);
  };
  t.onkeydown = (e) => {
    const cur = trying ? S.tr.val : o.val; const dir = o.reverse ? -1 : 1;
    const k = e.key;
    if ((e.ctrlKey || e.metaKey) && k === 'Enter') { e.preventDefault(); if (!trying) setSliderKey(o, 'thumb'); return; }
    if (k === 'ArrowRight' || k === 'ArrowUp') { e.preventDefault(); setV(cur + dir * o.step, true); }
    if (k === 'ArrowLeft' || k === 'ArrowDown') { e.preventDefault(); setV(cur - dir * o.step, true); }
    if (k === 'PageUp') { e.preventDefault(); setV(cur + o.step * 5, true); }
    if (k === 'PageDown') { e.preventDefault(); setV(cur - o.step * 5, true); }
    if (k === 'Home') { e.preventDefault(); setV(o.lo, true); }
    if (k === 'End') { e.preventDefault(); setV(o.hi, true); }
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (trying) toggleTry(o.id); else { const el = $(`.obj[data-obj="${o.id}"]`); el.focus(); } }
  };
  t.onpointerdown = (e) => {
    e.preventDefault(); const tr = t.parentElement.getBoundingClientRect(); t.setPointerCapture(e.pointerId);
    const mv = (ev) => { let f = clamp((ev.clientX - tr.left) / tr.width, 0, 1); if (o.reverse) f = 1 - f; const v = o.lo + f * (o.hi - o.lo); const vv = clamp(Math.round((v - o.lo) / o.step) * o.step + o.lo, o.lo, o.hi); if (trying) S.tr.val = vv; else o.val = vv; t.style.left = `${((o.reverse ? o.hi - vv : vv - o.lo) / (o.hi - o.lo)) * 100}%`; t.setAttribute('aria-valuenow', vv); const lab = $(`#slval-${o.id}`); if (lab) lab.textContent = vv; };
    t.onpointermove = mv; t.onpointerup = () => { t.onpointermove = null; t.onpointerup = null; renderSheet(); renderProps(); const n = $(`#thumb-${o.id}`); n && n.focus(); };
  };
}
function setSliderKey(o, from) {
  snap();
  if (o.key === o.val) { o.key = null; say(`${o.val} is no longer the correct value.`); }
  else { o.key = o.val; o.score.who = 'auto'; say(`Correct value: ${o.key}. Students score with exactly ${o.key}${o.tol ? ` or anything from ${o.key - o.tol} to ${o.key + o.tol}` : ''}.`); }
  render(); const n = from === 'btn' ? $(`#setkey-${o.id}`) : $(`#thumb-${o.id}`); n && n.focus();
}

// ---------- end attempt popover ----------
function openEaPop(o) {
  closePop(); renderCtx(); renderProps();
  const chip = $(`.eachip[data-ea="${o.id}"]`); const host = $('#win'); const r = chip.getBoundingClientRect(), w = host.getBoundingClientRect();
  const p = document.createElement('div'); p.className = 'pop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Hint button settings'); p.id = 'eapop';
  p.style.left = Math.min(r.left - w.left, w.width - 360) + 'px'; p.style.top = (r.bottom - w.top + 4) + 'px'; p.style.width = '360px';
  p.innerHTML = `<h3>Button in the text</h3>
    <div class="fields" style="padding:0">
      <div class="field"><label for="ea-title">Button text</label><input class="inp" id="ea-title" value="${esc(o.title)}"><span class="qn">title</span></div>
      <div class="field"><span id="ea-act-l">When pressed</span><span class="seg" role="radiogroup" aria-labelledby="ea-act-l" id="ea-act">${[['hint', 'Show a hint'], ['finish', 'Finish the question'], ['other', 'Other (step 5)']].map(([v, t]) => `<button type="button" role="radio" aria-checked="${o.action === v}" tabindex="${o.action === v ? 0 : -1}" data-v="${v}">${t}</button>`).join('')}</span></div>
      ${o.action === 'hint' ? `<div class="field top"><label for="ea-hint">The hint</label><textarea class="ta" id="ea-hint">${esc(o.hint)}</textarea><span class="help">Shown as feedback under the button after it is pressed (step 5).</span></div>
      <div class="field"><span></span><label class="chkl"><input type="checkbox" id="ea-retry" ${o.retry ? 'checked' : ''}> Students can answer again after the hint</label><span class="help">Makes the whole item <b>adaptive</b>: it stays open until the student checks an answer.</span><span class="qn">adaptive="true"</span></div>` : ''}
      <div class="field"><span></span><label class="chkl"><input type="checkbox" id="ea-count" ${o.count ? 'checked' : ''}> Counts as an attempt</label><span class="help">${o.action === 'hint' ? 'Usually off for a hint: asking for help does not use up a try.' : 'On: pressing it uses up one of the student’s tries.'}</span><span class="qn">count-attempt</span></div>
    </div><div class="row2"><button class="btn" type="button" id="ea-try">${ico('i-play')}Try it</button><button class="btn primary" type="button" id="ea-done">Done</button></div>`;
  host.appendChild(p); S.pop = o.id;
  const back = () => { closePop(); render(); const c = $(`.eachip[data-ea="${o.id}"]`); c && c.focus(); };
  p.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); }
    if (e.key === 'Tab') { const f = $$('button:not([tabindex="-1"]), input, textarea', p); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
  });
  $('#ea-title').oninput = (e) => { o.title = e.target.value; refreshLight(); };
  const h = $('#ea-hint'); if (h) { h.oninput = (e) => { o.hint = e.target.value; refreshLight(); }; }
  const rt = $('#ea-retry'); if (rt) rt.onchange = (e) => { snap(); o.retry = e.target.checked; D().adaptive = o.retry; refreshLight(); say(o.retry ? 'The item is now adaptive: students can answer again after the hint.' : 'The item is no longer adaptive.'); };
  $('#ea-count').onchange = (e) => { snap(); o.count = e.target.checked; refreshLight(); };
  bindSeg('ea-act', (v) => { snap(); o.action = v; if (v !== 'hint') { D().adaptive = false; } else D().adaptive = o.retry; render(); openEaPop(o); const b = $(`#ea-act [data-v="${v}"]`); b && b.focus(); if (v === 'other') say('Other actions (feedback, next steps) are set in step 5.'); });
  $('#ea-done').onclick = back;
  $('#ea-try').onclick = () => { closePop(); toggleTry(o.id); };
  $('#ea-title').focus();
}
function closePop() { const p = $('#eapop'); if (p) p.remove(); S.pop = null; }
function refreshLight() { // update the sheet text without rebuilding the popover
  const d = D(); renderProblems(); renderPath();
  const pop = $('#eapop'); const keep = pop && pop.parentNode ? pop : null; const a = document.activeElement; const id = a && a.id; const ss = a && a.selectionStart;
  renderSheet(); renderProps(); if (keep && !$('#eapop')) $('#win').appendChild(keep);
  if (id && $('#' + id) && document.activeElement !== $('#' + id)) { const n = $('#' + id); n.focus(); try { n.setSelectionRange(ss, ss); } catch (e) { } }
  if (S.view === 'xml') $('#altview').innerHTML = `<pre>${esc(docXML(d))}</pre>`;
}

// ---------- try it ----------
function toggleTry(id) {
  const o = findObj(id); if (!o) return;
  if (S.trying === id) { S.trying = null; S.tr = null; render(); const el = o.type === 'ea' ? $(`.eachip[data-ea="${id}"]`) : $(`.obj[data-obj="${id}"]`); el && el.focus(); say('Back to editing.'); return; }
  S.trying = id; S.sel = id; S.tr = { val: o.lo ?? 0, plays: 0, path: '', file: '', res: '', hint: false, pick: null };
  if (o.type === 'ea') { openEaTry(o); return; }
  render();
  const f = o.type === 'slider' ? $(`#thumb-${id}`) : $('#try-play') || $('#try-scrib') || $('[data-upf]'); f && f.focus();
  say(`Trying ${T[o.type].long.toLowerCase()} as a student. Esc goes back.`);
}
function bindTry(o) {
  if (!o) return;
  const res = (t) => { S.tr.res = t; const r = $('#try-res'); if (r) r.textContent = t; say(t); S.done.try = true; renderPath(); };
  const back = $('#try-back'); if (back) back.onclick = () => toggleTry(o.id);
  const obj = $(`.obj[data-obj="${o.id}"]`); if (obj) obj.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.trying === o.id) { e.preventDefault(); toggleTry(o.id); } });
  if (o.type === 'slider') {
    $('#try-check').onclick = () => { const v = S.tr.val; const ok = o.key != null && Math.abs(v - o.key) <= o.tol; res(`Answer ${v} · Score ${ok ? 1 : 0} of 1 · ${ok ? 'correct' : 'not correct'}`); };
    $('#try-fill').onclick = () => { S.tr.val = o.key ?? o.lo; renderSheet(); $('#try-fill').focus(); $('#try-check').click(); $('#try-fill').focus(); };
  }
  if (o.type === 'media') { const b = $('#try-play'); if (o.maxPlays && S.tr.plays >= o.maxPlays) { b.disabled = true; b.textContent = 'No plays left'; } b.onclick = () => { S.tr.plays++; renderSheet(); const n = $('#try-play'); n && (n.disabled ? $('#try-back').focus() : n.focus()); res(`Played ${S.tr.plays}${o.maxPlays ? ' of ' + o.maxPlays : ''} times · the answer is ${S.tr.plays} · not scored`); }; }
  if (o.type === 'drawing') {
    const sv = $('#drawsvg'); let drawing = false;
    const pt = (e) => { const r = sv.getBoundingClientRect(); return `${Math.round(e.clientX - r.left)} ${Math.round(e.clientY - r.top)}`; };
    sv.onpointerdown = (e) => { drawing = true; S.tr.path += ` M${pt(e)}`; sv.setPointerCapture(e.pointerId); };
    sv.onpointermove = (e) => { if (!drawing) return; S.tr.path += ` L${pt(e)}`; sv.querySelector('path').setAttribute('d', S.tr.path); };
    sv.onpointerup = () => { drawing = false; res('Your drawing is handed in as a picture · a person scores it'); };
    $('#try-scrib').onclick = () => { S.tr.path += ' M60 200 L60 160 L120 160'; renderSheet(); $('#try-scrib').focus(); res('Your drawing is handed in as a picture · a person scores it'); };
  }
  if (o.type === 'upload') $$('[data-upf]').forEach((b) => b.onclick = () => {
    const f = b.dataset.upf; const mime = f.endsWith('.pdf') ? 'application/pdf' : FILETYPES[1][0];
    const ok = !o.types.length && !o.other || o.types.includes(mime);
    if (ok) { S.tr.file = f; renderSheet(); $(`[data-upf="${f}"]`).focus(); res(`${f} handed in · a person scores it`); }
    else res(`${f} is not accepted: this question takes ${o.types.map(typeName).join(', ')} only`);
  });
}
function openEaTry(o) {
  const d = D(); const ch = d.blocks.find((b) => b.t === 'choice');
  const html = `<div class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">Try it: ${esc(d.title)} as a student</div><div class="db">
    <p style="margin:0">${esc(ch.prompt)}</p><div role="radiogroup" aria-label="${esc(ch.prompt)}">${ch.answers.map((a, i) => `<label class="chkl"><input type="radio" name="tq" value="${i}"> ${esc(a)}</label>`).join('<br>')}</div>
    <p style="margin:0">Not sure? <button class="btn" type="button" id="t-ea">${esc(o.title)}</button></p>
    <div id="t-hint" class="scorer" hidden><span class="lbl">Hint</span>${esc(o.hint)}</div>
    <div><button class="btn" type="button" id="t-submit">Check answer</button> <span class="res" id="t-res" role="status" style="font-weight:600"></span></div></div>
    <div class="df"><button class="btn primary" type="button" id="t-back">Back to editing</button></div></div>`;
  openDialog(html);
  const r = (t) => { $('#t-res').textContent = t; say(t); S.done.try = true; renderPath(); };
  $('#t-ea').onclick = () => { $('#t-hint').hidden = o.action !== 'hint'; r(o.action === 'hint' ? (d.adaptive ? 'Hint shown. The question stays open: you can still answer.' : 'Hint shown. The attempt has ended (the item is not adaptive).') : 'Attempt ended.'); if (!d.adaptive && o.action === 'hint') $('#t-submit').disabled = true; };
  $('#t-submit').onclick = () => { const v = $('input[name="tq"]:checked'); const ok = v && +v.value === ch.correct; r(`Score ${ok ? 1 : 0} of 1 · ${ok ? 'correct' : 'not correct'}${d.adaptive ? ' · the item is now finished' : ''}`); };
  $('#t-back').onclick = () => { closeDialog(); S.trying = null; const c = $(`.eachip[data-ea="${o.id}"]`); c && c.focus(); };
  $('input[name="tq"]').focus();
}

// ---------- menus & dialogs ----------
function menuAt(anchor, html, onPick) {
  closeMenu();
  const host = $('#win'); const r = anchor.getBoundingClientRect(), w = host.getBoundingClientRect();
  const m = document.createElement('div'); m.className = 'gallery'; m.setAttribute('role', 'menu'); m.id = 'gal';
  m.style.left = Math.min(r.left - w.left, w.width - 540) + 'px'; m.style.top = (r.bottom - w.top + 2) + 'px';
  const t = /<h4>(.*?)<\/h4>/.exec(html); if (t) m.setAttribute('aria-label', t[1]);
  m.innerHTML = html.replace(/<h4>/g, '<h4 role="presentation" aria-hidden="true">'); host.appendChild(m); anchor.setAttribute('aria-expanded', 'true');
  const all = $$('[role="menuitem"]', m); all.forEach((x) => x.tabIndex = -1);
  (all.find((x) => x.getAttribute('aria-disabled') !== 'true') || all[0]).focus();
  S.menu = { el: m, anchor };
  m.onkeydown = (e) => {
    const i = all.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const d = e.key === 'ArrowDown' ? 1 : -1; all[(i + d + all.length) % all.length].focus(); }
    if (e.key === 'Home') { e.preventDefault(); all[0].focus(); } if (e.key === 'End') { e.preventDefault(); all[all.length - 1].focus(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(true); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.activeElement.click(); }
    if (e.key === 'Tab') closeMenu();
  };
  all.forEach((x) => x.onclick = () => { if (x.getAttribute('aria-disabled') === 'true') { say(x.dataset.why || 'Not available here.'); return; } closeMenu(); onPick(x.dataset.v); });
}
function closeMenu(refocus) { if (S.menu) { const a = S.menu.anchor; S.menu.el.remove(); a.setAttribute('aria-expanded', 'false'); S.menu = null; if (refocus) a.focus(); } }
let dlgReturn = null;
function openDialog(html) {
  dlgReturn = document.activeElement;
  const sc = $('#scrim'); sc.innerHTML = html; sc.hidden = false;
  const d = $('.dialog', sc);
  d.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialog(); }
    if (e.key === 'Tab') { const f = $$('button:not([disabled]), input, select, textarea', d); const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
  });
  return d;
}
function closeDialog(target) { const sc = $('#scrim'); sc.hidden = true; sc.innerHTML = ''; const t = target || dlgReturn; if (t && document.body.contains(t)) t.focus(); else $('#page').focus(); if (S.trying && findObj(S.trying)?.type === 'ea') S.trying = null; }

function galleryHTML() {
  const d = D(); const inl = d.blocks && d.blocks.some((b) => b.cursor && b.t === 'p');
  const item = (t, dis) => `<div role="menuitem" data-v="${t}" ${dis ? `aria-disabled="true" data-why="${esc(dis)}"` : ''}>${ico(T[t].icon)}<span>${T[t].name}</span><small>${dis ? esc(dis) : T[t].help}</small></div>`;
  if (d.kind === 'xml') return `<h4>Other questions</h4><div role="menuitem" aria-disabled="true" data-why="This imported item is opened as is.">${ico('i-box')}<span class="muted">Insert in another item</span><small>This imported item is kept as is</small></div>`;
  return `<h4>Other questions</h4>${item('slider')}${item('media')}${item('drawing')}${item('upload')}${item('ea', inl ? '' : 'Click in a sentence first: the button sits in the text.')}${item('pci')}<div role="menuitem" aria-disabled="true" data-why="Old format. Imported ones are kept as is; new custom questions are PCIs.">${ico('i-box')}<span class="muted">Old custom question</span><small>Kept when imported; not for new questions</small></div><h4>Choose, order, text, pictures</h4><div role="menuitem" aria-disabled="true" data-why="See steps 3a and 3b.">${ico('i-choice')}<span class="muted">Multiple choice, hotspot…</span><small>As in steps 3a and 3b</small></div>`;
}
function insertQuestion(type) {
  const d = D();
  if (type === 'pci') { openPciInsert(); return; }
  if (type === 'ea') {
    const b = d.blocks.find((x) => x.cursor && x.t === 'p'); snap(); const o = newObj('ea', d); b.ea = o; d.adaptive = o.retry; S.sel = o.id; render(); openEaPop(o);
    say('Hint button inserted at the cursor. Type the hint; the item becomes adaptive so students can answer again.'); return;
  }
  const make = (o) => { snap(); const at = d.blocks.findIndex((b) => b.cursor) + 1 || d.blocks.length; d.blocks.splice(at, 0, { t: 'obj', o }); S.sel = o.id; render(); return o; };
  if (type === 'slider') { const o = make(newObj('slider', d)); const f = $('#pp-hi'); f && f.focus(); say('Slider inserted, 0 to 10. Set its range in Properties, then move it to the correct value.'); return; }
  if (type === 'media') { openMediaDialog((file, kind, mime, len) => { const o = newObj('media', d); Object.assign(o, { file, kind, mime, len }); make(o); const f = $('#pp-maxp-n') || $('#pp-plays'); const s = $('#pp-plays'); s && s.querySelector('[aria-checked="true"]').focus(); say(`${kind === 'video' ? 'Video' : 'Audio'} inserted. Set how often students may play it, and add captions.`); }); return; }
  if (type === 'drawing') { openPicDialog((pic) => { const o = newObj('drawing', d); o.pic = pic; make(o); const f = $('#pp-instr'); f && f.focus(); say('Drawing inserted. Scored by a person: write what the scorer should look for.'); }); return; }
  if (type === 'upload') { const o = make(newObj('upload', d)); const f = $('#pp-t-0'); f && f.focus(); say('Upload inserted. Students hand in one PDF; change the file types in Properties.'); }
}
function openPicDialog(done) {
  const html = `<div class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">Picture students draw on</div><div class="db">
    <div>Choose it from the package (Media) or from this computer. Same dialog as for picture questions (step 3b).</div>
    <div class="media" role="group" aria-label="Pictures in the package">${Object.keys(PICS).map((k) => `<button type="button" aria-pressed="false" data-k="${k}"><img src="${picURL(k)}" alt="">${PICS[k].file}</button>`).join('')}</div>
    <div class="field"><label for="dlg-alt">Description</label><input class="inp" id="dlg-alt" aria-describedby="dlg-alt-h dlg-alt-e"><span class="help" id="dlg-alt-h">What a screen reader says. A picture students work on is never decorative.</span><span class="err" id="dlg-alt-e" hidden></span></div></div>
    <div class="df"><button class="btn" type="button" id="dlg-cancel">Cancel</button><button class="btn primary" type="button" id="dlg-ok">Insert</button></div></div>`;
  const d = openDialog(html); let key = null;
  $$('.media button', d).forEach((b) => b.onclick = () => { key = b.dataset.k; $$('.media button', d).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    if (!key) { say('Choose a picture first.'); $('.media button', d).focus(); return; }
    const alt = $('#dlg-alt').value.trim();
    if (!alt) { const e = $('#dlg-alt-e'); e.hidden = false; e.textContent = 'Describe the picture first (ALT-01).'; $('#dlg-alt').setAttribute('aria-invalid', 'true'); $('#dlg-alt').focus(); return; }
    closeDialog(document.body); done({ key, alt, w: PICS[key].w, h: PICS[key].h });
  };
  $('.media button', d).focus();
}
function openMediaDialog(done) {
  const html = `<div class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">Audio or video</div><div class="db">
    <div>Choose a file from the package (Media) or from this computer.</div>
    <div class="media" role="group" aria-label="Audio and video in the package">${AUDIO.map((a, i) => `<button type="button" aria-pressed="false" data-i="${i}"><span class="ph">${a.kind === 'video' ? 'VIDEO' : 'AUDIO'}</span>${a.file}<span class="muted">${a.len}</span></button>`).join('')}</div>
    <div><button class="btn" type="button" id="dlg-file">From this computer…</button></div></div>
    <div class="df"><button class="btn" type="button" id="dlg-cancel">Cancel</button><button class="btn primary" type="button" id="dlg-ok">Insert</button></div></div>`;
  const d = openDialog(html); let pick = null;
  $$('.media button', d).forEach((b) => b.onclick = () => { pick = AUDIO[+b.dataset.i]; $$('.media button', d).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
  $('#dlg-file').onclick = () => say('The file picker is not part of this prototype.');
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { if (!pick) { say('Choose a file first.'); return; } closeDialog(document.body); done(pick.file, pick.kind, pick.mime, pick.len); };
  $('.media button', d).focus();
}
function openTrackDialog(o) {
  const html = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">Add captions or subtitles</div><div class="db">
    <div class="field"><label for="tk-src">Text file (WebVTT)</label><select class="sel" id="tk-src">${VTT.map((v) => `<option>${v.file}</option>`).join('')}</select><span class="help">From the package Media folder.</span><span class="qn">src</span></div>
    <div class="field"><label for="tk-kind">Kind</label><select class="sel" id="tk-kind"><option value="captions">Captions (speech and sounds, for deaf students)</option><option value="subtitles">Subtitles (translation)</option><option value="descriptions">Audio description (text)</option><option value="chapters">Chapters</option><option value="metadata">Metadata</option></select><span class="qn">kind</span></div>
    <div class="field"><label for="tk-lang">Language</label><input class="inp" id="tk-lang" value="en"><span class="qn">srclang</span></div>
    <div class="field"><label for="tk-label">Track name</label><input class="inp" id="tk-label" value="English"><span class="help">What students see in the CC menu (ADR 0024).</span><span class="qn">label</span></div>
    <div class="field"><span></span><label class="chkl"><input type="checkbox" id="tk-def" ${o.tracks.length ? '' : 'checked'}> On by default</label><span class="qn">default</span></div></div>
    <div class="df"><button class="btn" type="button" id="dlg-cancel">Cancel</button><button class="btn primary" type="button" id="dlg-ok">Add</button></div></div>`;
  openDialog(html);
  $('#tk-src').onchange = (e) => { const v = VTT.find((x) => x.file === e.target.value); $('#tk-lang').value = v.lang; $('#tk-label').value = v.lang === 'nl' ? 'Nederlands' : 'English'; };
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { snap(); o.tracks.push({ src: $('#tk-src').value, kind: $('#tk-kind').value, srclang: $('#tk-lang').value.trim(), label: $('#tk-label').value.trim(), def: $('#tk-def').checked }); closeDialog(document.body); render(); const b = $('#pp-addtrack'); b && b.focus(); say(`Captions added: ${o.tracks[o.tracks.length - 1].label}.`); };
  $('#tk-src').focus();
}
function openPciInsert() {
  const html = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">Custom question (PCI)</div><div class="db">
    <p style="margin:0">A custom question comes from a <b>module</b>: a JavaScript file in the package that draws the question. The editor cannot draw it, only set it up.</p>
    <div class="field"><label for="pci-mod">Module in this package</label><select class="sel" id="pci-mod"><option>modules/fraction-grid.js (fraction grid, example.org)</option></select></div>
    <p class="muted" style="margin:0">This prototype opens an imported custom question instead: see the tab “Saving up (imported)”.</p></div>
    <div class="df"><button class="btn primary" type="button" id="dlg-cancel">Close</button></div></div>`;
  openDialog(html); $('#dlg-cancel').onclick = () => closeDialog(); $('#pci-mod').focus();
}

// ---------- context group ----------
function renderCtx() {
  const c = $('#ctx'); const o = S.sel && findObj(S.sel);
  if (D().kind === 'xml') c.innerHTML = `<span class="nm">Imported item</span><button class="tbtn" type="button" tabindex="-1" data-c="pci">${ico('i-box')}Open custom question</button>`;
  else if (o) c.innerHTML = `<span class="nm">${T[o.type].long}</span><button class="tbtn" type="button" tabindex="-1" data-c="try">${ico('i-play')}${S.trying === o.id ? 'Back to editing' : 'Try it'}</button>`;
  else c.innerHTML = '<span class="nm">Insert question › Other questions</span>';
  $$('[data-c]', c).forEach((b) => b.onclick = () => { if (b.dataset.c === 'try') toggleTry(o.id); if (b.dataset.c === 'pci') openPane(); });
}

// ---------- properties ----------
const fld = (id, label, ctl, help, qnm, top) => `<div class="field${top ? ' top' : ''}"><label for="${id}">${label}</label>${ctl}${help ? `<span class="help">${help}</span>` : ''}${qnm ? `<span class="qn">${qnm}</span>` : ''}</div>`;
const sec = (id, title, hint, body, open = true) => `<details class="sec" ${open ? 'open' : ''} id="${id}"><summary>${ico('i-chev-r', 'i chev')}${title}<span class="hint">${hint || ''}</span></summary><div class="fields">${body}</div></details>`;
const segc = (id, label, opts, val, qnm, help) => `<div class="field"><span id="${id}-l">${label}</span><span class="seg" role="radiogroup" aria-labelledby="${id}-l" id="${id}">${opts.map(([v, t, dis]) => `<button type="button" role="radio" aria-checked="${String(v) === String(val)}" tabindex="${String(v) === String(val) ? 0 : -1}" data-v="${v}" ${dis ? `aria-disabled="true" data-why="${esc(dis)}"` : ''}>${t}</button>`).join('')}</span>${help ? `<span class="help">${help}</span>` : ''}${qnm ? `<span class="qn">${qnm}</span>` : ''}</div>`;
function bindSeg(id, fn) { const g = $('#' + id); if (!g) return; const bs = $$('button', g); bs.forEach((b, k) => { b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true') { say(b.dataset.why); return; } fn(b.dataset.v); setTimeout(() => { const m = $(`#${id} [data-v="${b.dataset.v}"]`); m && m.focus(); }); }; b.onkeydown = (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); let j = k; for (let s = 0; s < bs.length; s++) { j = (j + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length; if (bs[j].getAttribute('aria-disabled') !== 'true') break; } bs[j].click(); } }; }); }
function scoringSection(o) {
  const s = o.score;
  const autoWhy = o.type === 'drawing' ? 'A drawing cannot be checked automatically.' : o.type === 'upload' ? 'A file cannot be checked automatically.' : o.type === 'media' ? 'Counting plays as points is set in step 4.' : '';
  let h = segc('pp-who', 'Scored', [['auto', 'Automatically', autoWhy], ['person', 'By a person'], ['system', 'By another system'], ['none', 'Not scored']], s.who, 'external-scored', s.who === 'auto' ? (o.type === 'slider' ? 'Against the correct value, by the response processing.' : '') : s.who === 'person' ? 'A teacher or marker gives the points after the test.' : s.who === 'system' ? 'An outside service (e.g. a marking engine) sends the points back.' : 'The answer is kept, but gives no points.');
  if (o.type === 'slider' && s.who === 'auto') {
    h += fld('pp-key', 'Correct value', `<input class="num" type="number" id="pp-key" value="${o.key ?? ''}" step="${o.step}" min="${o.lo}" max="${o.hi}" placeholder="—">`, 'Same as Mark correct on the slider.', 'qti-correct-response');
    h += fld('pp-tol', 'Also accept ±', `<span class="range"><input class="num" type="number" id="pp-tol" min="0" step="${o.step}" value="${o.tol}"> <span class="muted">${o.key != null && o.tol ? `${o.key - o.tol} to ${o.key + o.tol}` : 'exactly the value'}</span></span>`, 'A range is a scoring rule: it touches step 4.', 'qti-gte · qti-lte');
  }
  if (s.who === 'person' || s.who === 'system') {
    h += fld('pp-pts', 'Points', `<input class="num" type="number" min="0" id="pp-pts" value="${s.points}">`, 'The highest score a scorer can give.', 'normal-maximum');
    if (s.who === 'person') h += fld('pp-instr', 'For the scorer', `<textarea class="ta" id="pp-instr" style="height:64px" placeholder="What earns the points?">${esc(s.instr)}</textarea>`, 'Shown to scorers only, never to students.', 'qti-rubric-block use="scoring" view="scorer"', true);
    h += `<div class="field"><span>Score name</span><span><code>SCORE_${esc(o.rid)}</code></span><span class="help">Its own score, set from outside the item; the delivery system adds it to SCORE.</span><span class="qn">qti-outcome-declaration external-scored="${s.who === 'person' ? 'human' : 'externalMachine'}"</span></div>`;
  }
  h += `<div class="field"><span></span><button class="btn link" type="button" id="pp-scoring">Scoring… (step 4)</button></div>`;
  return sec('s-score', o.type === 'slider' ? '2 Correct answer and scoring' : '2 Scoring', WHO[s.who][1], h);
}
function renderProps() {
  const P = $('#pb-p'), A = $('#pb-a'); const openState = {}; $$('details.sec', P).forEach((d) => openState[d.id] = d.open);
  const d = D(); const o = S.sel && findObj(S.sel);
  if (d.kind === 'xml') { P.innerHTML = `<div class="crumbs">Saving up (imported)</div><div class="ptitle"><b>Imported item</b><span class="muted">Opened as is. Enter on the custom question opens its panel.</span></div>` + sec('s-imp', 'Round trip', '', `<p style="margin:0">${d.roundTrip ? `${ico('i-ok')} <b class="ok-t">Opened and written back unchanged</b>: the editor read this file and wrote back exactly the same text before you changed anything.` : `${ico('i-warn')} <b class="warn-t">The file changes when written back</b>; see the list before saving.`}</p>`); A.innerHTML = '<div class="fields"><p class="muted">Select a question.</p></div>'; return; }
  if (!o) { P.innerHTML = `<div class="crumbs">${esc(d.title)}</div><div class="ptitle"><b>Item</b></div>` + sec('s-item', 'Item', '', `${fld('pp-adapt', 'Adaptive', `<label class="chkl"><input type="checkbox" id="pp-adapt" ${d.adaptive ? 'checked' : ''}> Students can answer again after feedback</label>`, 'Usually set for you by a hint button.', 'adaptive')}`); A.innerHTML = '<div class="fields"><p class="muted">Select a question.</p></div>'; const ad = $('#pp-adapt'); if (ad) ad.onchange = (e) => { snap(); d.adaptive = e.target.checked; render(); $('#pp-adapt').focus(); }; return; }
  let h = `<div class="crumbs">${esc(d.title)} › <b>${T[o.type].long}</b></div><div class="ptitle"><b>${T[o.type].long}</b><span class="qn">${T[o.type].qti}</span></div>`;
  if (o.type === 'ea') {
    h += sec('s-how', '1 What the button does', '', `<div class="field"><span>Button text</span><span>${esc(o.title)}</span><span class="qn">title</span></div><div class="field"><span>When pressed</span><span>${{ hint: 'shows a hint', finish: 'finishes the question', other: 'see step 5' }[o.action]}</span></div><div class="field"><span>Counts as an attempt</span><span>${o.count ? 'yes' : 'no'}</span><span class="qn">count-attempt="${o.count}"</span></div><div class="field"><span>Item</span><span>${d.adaptive ? 'adaptive: students can answer again' : 'not adaptive'}</span><span class="qn">adaptive</span></div><div class="field"><span></span><button class="btn" type="button" id="pp-eaopen">Button settings… (Enter on the button)</button></div><div class="field"><span></span><button class="btn link" type="button" id="pp-fb">Feedback… (step 5)</button></div>`);
    h += sec('s-score', '2 Scoring', 'not scored', '<p style="margin:0">The button itself is not scored. Its answer (pressed: yes/no) steers feedback and the response processing.</p>');
    h += sec('s-av', '4 Answer variable and more', o.rid, `${fld('pp-rid', 'Answer name', `<input class="inp" id="pp-rid" value="${esc(o.rid)}">`, '', 'response-identifier')}<div class="field top"><span>Stored as</span><div class="declbox">${esc(o.rid)}: yes or no. True when the student ended the attempt with this button.<br><span class="qn" style="display:inline">base-type <code>boolean</code> · cardinality <code>single</code></span></div></div>`, false);
    P.innerHTML = h; $$('details.sec', P).forEach((x) => { if (x.id in openState) x.open = openState[x.id]; });
    $('#pp-eaopen').onclick = () => openEaPop(o); $('#pp-fb').onclick = () => say('Feedback is designed in step 5.');
    const rid = $('#pp-rid'); rid.onchange = () => { const v = rid.value.trim(); if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(v)) { rid.setAttribute('aria-invalid', 'true'); say('Not possible: the answer name must start with a letter (BIND-01).'); return; } propVal(() => { o.rid = v; }); };
    A.innerHTML = `<div class="fields"><p style="margin:0">The button is read as “${esc(o.title)}, button”. Keep the text short and clear about what happens.</p></div>`;
    return;
  }
  let how = '';
  if (o.type === 'slider') {
    how += `<div class="field"><span>Range</span><span class="range"><label>from <input class="num" type="number" min="0" id="pp-lo" value="${o.lo}"></label><label>to <input class="num" type="number" min="0" id="pp-hi" value="${o.hi}"></label></span><span class="help">No values below 0: QTI 3.0.1 does not allow them (ADR 0011).</span><span class="qn">lower-bound · upper-bound</span></div>`;
    how += fld('pp-step', 'Step', `<input class="num" type="number" min="0" id="pp-step" value="${o.step}">`, `${Math.round((o.hi - o.lo) / o.step) + 1} positions.`, 'step');
    how += fld('pp-sl', 'Step labels', `<label class="chkl"><input type="checkbox" id="pp-sl" ${o.stepLabel ? 'checked' : ''}> Show a label at every step</label>`, '', 'step-label');
    how += segc('pp-or', 'Direction', [['horizontal', 'Horizontal'], ['vertical', 'Vertical']], o.orient, 'orientation');
    how += fld('pp-rev', 'Order', `<label class="chkl"><input type="checkbox" id="pp-rev" ${o.reverse ? 'checked' : ''}> Highest value first</label>`, '', 'reverse');
    how += `<div class="field"><span>Answer is</span><span>${sliderBase(o) === 'integer' ? 'a whole number' : 'a number with decimals'}</span><span class="help">Follows from the range and the step.</span><span class="qn">base-type</span></div>`;
  }
  if (o.type === 'media') {
    how += `<div class="field"><span>File</span><span>${esc(o.file || '—')} <button class="btn link" type="button" id="pp-file">Change…</button></span><span class="qn">${o.kind} › source</span></div>`;
    how += segc('pp-plays', 'Students may play it', [['0', 'Any number of times'], ['n', 'At most…']], o.maxPlays ? 'n' : '0', 'max-plays');
    if (o.maxPlays) how += fld('pp-maxp-n', 'At most', `<span class="range"><input class="num" type="number" min="1" id="pp-maxp-n" value="${o.maxPlays}"> times</span>`, '', 'max-plays');
    how += fld('pp-minp', 'At least', `<span class="range"><input class="num" type="number" min="0" id="pp-minp" value="${o.minPlays}"> times before they can continue</span>`, '', 'min-plays');
    how += fld('pp-auto', 'Start', `<label class="chkl"><input type="checkbox" id="pp-auto" ${o.autostart ? 'checked' : ''}> Start by itself when the question opens</label>`, 'Always written, because QTI has no default for it.', 'autostart');
    how += fld('pp-loop', 'Repeat', `<label class="chkl"><input type="checkbox" id="pp-loop" ${o.loop ? 'checked' : ''}> Play again from the start when it ends</label>`, '', 'loop');
    if (o.kind === 'video') how += `<div class="field"><span>Size</span><span class="range"><label>W <input class="num" id="pp-vw" type="number" value="${o.w}"></label><label>H <input class="num" id="pp-vh" type="number" value="${o.h}"></label></span></div>`;
    how += `<div class="field top"><span>Captions</span><div class="tracks">${o.tracks.map((t, i) => `<div class="tr"><span>${esc(t.label || t.srclang)} <span class="muted">${esc(t.kind)}</span></span><span class="muted">${esc(t.src)}</span><span>${esc(t.srclang)}</span><span>${t.def ? 'on by default' : ''}</span><button class="lbtn icon" type="button" data-deltrack="${i}" aria-label="Remove ${esc(t.label || t.srclang)} captions">${ico('i-close')}</button></div>`).join('') || '<span class="muted">None yet</span>'}<span><button class="btn" type="button" id="pp-addtrack">${ico('i-cc')}Add captions…</button></span></div><span class="qn">track (kind, src, srclang, label, default)</span></div>`;
  }
  if (o.type === 'drawing') {
    how += fld('pp-alt', 'Background description', `<input class="inp" id="pp-alt" value="${esc(o.pic.alt)}" ${o.pic.alt ? '' : 'aria-invalid="true"'}>`, 'What a screen reader says (ALT-01).', 'img alt');
    how += `<div class="field"><span>Background</span><span>${esc(PICS[o.pic.key].file)} · ${o.pic.w} × ${o.pic.h} <button class="btn link" type="button" id="pp-chpic">Change…</button></span><span class="help">Students hand in a picture in the same format.</span><span class="qn">img | picture | object</span></div>`;
  }
  if (o.type === 'upload') {
    how += `<div class="field top"><span>Students may hand in</span><div class="typegrid" role="group" aria-label="Allowed file types">${FILETYPES.map(([m, n], i) => `<label class="chkl"><input type="checkbox" id="pp-t-${i}" data-mime="${m}" ${o.types.includes(m) ? 'checked' : ''}> ${n}</label>`).join('')}</div><span class="help">${o.types.length || o.other ? '' : 'Nothing ticked = any file. '}One file per student.</span><span class="qn">type="${esc(o.types.concat(o.other ? [o.other] : []).join(' '))}"</span></div>`;
    how += fld('pp-other', 'Other type', `<input class="inp" id="pp-other" value="${esc(o.other)}" placeholder="MIME type, e.g. text/csv">`, '', 'type');
  }
  h += sec('s-how', '1 How students answer', '', how);
  h += scoringSection(o);
  h += sec('s-look', '3 Look', '', fld('pp-ocls', 'Other classes', `<input class="inp" id="pp-ocls" value="${esc(o.extraClass)}" placeholder="Search classes…">`, '', 'class'), false);
  const store = { slider: `one ${sliderBase(o) === 'integer' ? 'whole number' : 'number'}`, media: 'one whole number (how many plays)', drawing: 'one file (the drawing)', upload: 'one file' }[o.type];
  let av = fld('pp-rid', 'Answer name', `<input class="inp" id="pp-rid" value="${esc(o.rid)}">`, '', 'response-identifier');
  av += `<div class="field top"><span>Stored as</span><div class="declbox">${esc(o.rid)}: ${store}. Follows from the settings above.<br><span class="qn" style="display:inline">base-type <code>${{ slider: sliderBase(o), media: 'integer', drawing: 'file', upload: 'file' }[o.type]}</code> · cardinality <code>single</code></span></div></div>`;
  if (o.type === 'media') av += fld('pp-coords', 'Position on a picture', `<input class="inp" id="pp-coords" value="${esc(o.coords)}" placeholder="x,y,width,height">`, 'Rarely used: where the player sits on a picture.', 'coords');
  av += fld('pp-id', 'ID', `<input class="inp" id="pp-id" value="${esc(o.idAttr)}">`, '', 'id') + fld('pp-data', 'Data attributes', `<input class="inp" id="pp-data" value="${esc(o.data)}" placeholder="name=value">`, '', 'data-*');
  h += sec('s-av', '4 Answer variable and more', o.rid, av, false);
  P.innerHTML = h;
  $$('details.sec', P).forEach((x) => { if (x.id in openState) x.open = openState[x.id]; });
  bindProps(o);
  A.innerHTML = `<div class="fields">${o.type === 'media' ? `<p style="margin:0">${o.tracks.length ? `${ico('i-ok')} Captions: ${o.tracks.map((t) => esc(t.label)).join(', ')}.` : `${ico('i-warn')} No captions. Deaf and hard-of-hearing students miss the content.`}</p><p class="help muted" style="margin:0">A transcript can go in the text, or as alternative content (step 7).</p>` : ''}
    ${o.type === 'drawing' ? '<p style="margin:0">Drawing needs a pointer. Students who cannot draw need another way to answer, e.g. a long answer as alternative (PNP, step 7).</p>' : ''}
    ${o.type === 'slider' ? '<p style="margin:0">The player gives the slider arrow keys; the value is read out.</p>' : ''}
    ${fld('pa-lab', 'Screen reader label', '<input class="inp" id="pa-lab" placeholder="From the question text">', '', 'aria-label')}${fld('pa-tts', 'Reading aloud', '<label class="chkl"><input type="checkbox" id="pa-tts"> Do not read aloud</label>', '', 'data-qti-suppress-tts')}<div class="field"><span></span><button class="btn link" type="button">All ARIA attributes (46)…</button></div></div>`;
}
function propVal(fn) { snap(); fn(); const a = document.activeElement && document.activeElement.id; renderSheet(); renderProblems(); renderPath(); if (S.view === 'xml') $('#altview').innerHTML = `<pre>${esc(docXML(D()))}</pre>`; }
function propFull(fn, focusId) { snap(); fn(); render(); const f = focusId && $('#' + focusId); f && f.focus(); }
const setVal = (id, v) => { const e = $('#' + id); if (e) e.value = v ?? ''; };
function bindProps(o) {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  on('pp-scoring', 'onclick', () => say('Scoring opens in step 4: points, ranges and own rules.'));
  bindSeg('pp-who', (v) => propFull(() => { o.score.who = v; }));
  if (o.type === 'slider') {
    on('pp-lo', 'onchange', (e) => propVal(() => { let v = +e.target.value; if (v < 0) { v = 0; say('Not possible: QTI 3.0.1 does not allow values below 0 (ADR 0011).'); } o.lo = v; if (o.hi < v) { o.hi = v; say(`“to” raised to ${v} (MINMAX-05).`); } o.val = clamp(o.val, o.lo, o.hi); if (o.key != null) o.key = clamp(o.key, o.lo, o.hi); setVal('pp-lo', o.lo); setVal('pp-hi', o.hi); }));
    on('pp-hi', 'onchange', (e) => propVal(() => { let v = Math.max(0, +e.target.value); if (v < o.lo) { v = o.lo; say(`Not possible: “to” cannot be lower than “from” (MINMAX-05).`); } o.hi = v; o.val = clamp(o.val, o.lo, o.hi); if (o.key != null) o.key = clamp(o.key, o.lo, o.hi); setVal('pp-hi', o.hi); }));
    on('pp-step', 'onchange', (e) => propVal(() => { let v = +e.target.value; if (!(v > 0)) { v = 1; say('The step must be more than 0.'); } o.step = v; setVal('pp-step', v); }));
    on('pp-sl', 'onchange', (e) => propVal(() => { o.stepLabel = e.target.checked; }));
    bindSeg('pp-or', (v) => propFull(() => { o.orient = v; }));
    on('pp-rev', 'onchange', (e) => propVal(() => { o.reverse = e.target.checked; }));
    on('pp-key', 'onchange', (e) => propVal(() => { if (e.target.value === '') { o.key = null; return; } const v = clamp(Math.round((+e.target.value - o.lo) / o.step) * o.step + o.lo, o.lo, o.hi); o.key = v; o.val = v; setVal('pp-key', v); if (v !== +e.target.value) say(`Rounded to ${v}, the nearest step.`); }));
    on('pp-tol', 'onchange', (e) => propVal(() => { o.tol = Math.max(0, +e.target.value || 0); setVal('pp-tol', o.tol); }));
  }
  if (o.type === 'media') {
    on('pp-file', 'onclick', () => openMediaDialog((file, kind, mime, len) => { snap(); Object.assign(o, { file, kind, mime, len }); render(); }));
    bindSeg('pp-plays', (v) => propFull(() => { o.maxPlays = v === '0' ? 0 : Math.max(o.minPlays, 2); }));
    on('pp-maxp-n', 'onchange', (e) => propVal(() => { o.maxPlays = Math.max(1, +e.target.value || 1); if (o.minPlays > o.maxPlays) { o.minPlays = o.maxPlays; say(`“At least” lowered to ${o.maxPlays} (MINMAX-04).`); setVal('pp-minp', o.minPlays); } setVal('pp-maxp-n', o.maxPlays); }));
    on('pp-minp', 'onchange', (e) => propVal(() => { o.minPlays = Math.max(0, +e.target.value || 0); if (o.maxPlays && o.minPlays > o.maxPlays) { o.maxPlays = o.minPlays; say(`“At most” raised to ${o.minPlays} (MINMAX-04).`); setVal('pp-maxp-n', o.maxPlays); } setVal('pp-minp', o.minPlays); }));
    on('pp-auto', 'onchange', (e) => propVal(() => { o.autostart = e.target.checked; }));
    on('pp-loop', 'onchange', (e) => propVal(() => { o.loop = e.target.checked; }));
    on('pp-addtrack', 'onclick', () => openTrackDialog(o));
    $$('[data-deltrack]').forEach((b) => b.onclick = () => propFull(() => { const t = o.tracks.splice(+b.dataset.deltrack, 1)[0]; say(`Removed ${t.label} captions. Ctrl+Z brings them back.`); }, 'pp-addtrack'));
    on('pp-coords', 'oninput', (e) => { o.coords = e.target.value; });
  }
  if (o.type === 'drawing') { on('pp-alt', 'oninput', (e) => { o.pic.alt = e.target.value; e.target.toggleAttribute('aria-invalid', !o.pic.alt.trim()); renderProblems(); }); on('pp-alt', 'onchange', () => propVal(() => { })); on('pp-chpic', 'onclick', () => openPicDialog((pic) => propFull(() => { o.pic = pic; }))); }
  if (o.type === 'upload') { $$('[data-mime]').forEach((c) => c.onchange = () => propVal(() => { o.types = $$('[data-mime]').filter((x) => x.checked).map((x) => x.dataset.mime); const q = c.closest('.field').querySelector('.qn'); if (q) q.textContent = `type="${o.types.join(' ')}"`; })); on('pp-other', 'onchange', (e) => propVal(() => { o.other = e.target.value.trim(); })); }
  on('pp-pts', 'onchange', (e) => propVal(() => { o.score.points = Math.max(0, +e.target.value || 0); setVal('pp-pts', o.score.points); }));
  on('pp-instr', 'oninput', (e) => { if (!e.target._s) { snap(); e.target._s = 1; } o.score.instr = e.target.value; renderProblems(); });
  on('pp-instr', 'onchange', () => { renderSheet(); renderProblems(); renderPath(); });
  on('pp-rid', 'onchange', (e) => { const v = e.target.value.trim(); if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(v) || objs().some((x) => x !== o && x.rid === v)) { e.target.setAttribute('aria-invalid', 'true'); say('Not possible: the answer name must be unique and start with a letter (BIND-01).'); return; } propVal(() => { o.rid = v; }); });
  on('pp-ocls', 'oninput', (e) => { o.extraClass = e.target.value; });
  on('pp-id', 'oninput', (e) => { o.idAttr = e.target.value; });
  on('pp-data', 'oninput', (e) => { o.data = e.target.value; });
  // Esc in Properties returns to the object on the page (model C for media)
  $('#pb-p').onkeydown = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) { const el = $(`.obj[data-obj="${o.id}"]`); if (el) { e.preventDefault(); el.focus(); } } };
}

// ---------- imported document (PCI + old custom) ----------
function pciEl(d = D()) { return d.dom.getElementsByTagName('qti-portable-custom-interaction')[0]; }
function renderXmlDoc(d) {
  const body = d.dom.getElementsByTagName('qti-item-body')[0]; let h = `<h2>${esc(d.dom.documentElement.getAttribute('title'))}</h2>`;
  [...body.children].forEach((el) => {
    if (el.localName === 'p') h += `<p>${esc(el.textContent)}</p>`;
    if (el.localName === 'qti-portable-custom-interaction') {
      const t = el.getAttribute('custom-interaction-type-identifier'); const short = t.split(':').pop(); const by = (t.split(':')[2] || '');
      const mods = [...el.getElementsByTagName('qti-interaction-module')];
      const datas = [...el.attributes].filter((a) => a.name.startsWith('data-'));
      const prompt = el.getElementsByTagName('qti-prompt')[0];
      h += `<div class="obj${S.sel === 'pci' ? ' is-sel' : ''}" contenteditable="false" tabindex="0" role="group" aria-roledescription="custom question" data-pci="1" aria-label="Custom question ${esc(short)} from ${esc(by)}. ${datas.length} settings. The editor cannot show it; Enter opens its panel.">
        <span class="otab" aria-hidden="true">${ico('i-box')}Custom question (PCI)</span>
        <p class="prompt">${prompt ? esc(prompt.textContent) : ''}</p>
        <div class="pcibox"><span class="ic" aria-hidden="true">PCI</span><dl><dt>Type</dt><dd><b>${esc(short)}</b> from ${esc(by)}</dd><dt>Settings</dt><dd>${datas.map((a) => `${esc(a.name.slice(5))} = ${esc(a.value)}`).join(' · ')}</dd><dt>Runs</dt><dd>${mods.map((m) => esc(m.getAttribute('primary-path'))).join(', ')}</dd></dl>
          <span></span><span class="muted">The editor cannot draw this question itself. Try it runs the module in the player.</span></div>
        <div class="yield"><span>Students hand in: <b>${esc(storeOf(d, el.getAttribute('response-identifier')))}</b></span><span class="who">${ico('i-auto')}scored automatically (match_correct)</span><span class="grow"></span><button class="kbtn" type="button" tabindex="-1" id="pci-open">Open settings</button></div></div>`;
    }
    if (el.localName === 'qti-custom-interaction') h += `<div class="obj" contenteditable="false" tabindex="0" role="group" aria-roledescription="old custom question" aria-label="Old custom question, kept exactly as imported. It cannot be edited or tried here." data-legacy="1"><span class="otab" aria-hidden="true">${ico('i-box')}Old custom question</span><div class="legacy">Kept exactly as imported. This old format (<code>qti-custom-interaction</code>) cannot be edited or tried here, and no player is required to support it. <button class="btn link" type="button" id="legacy-xml" aria-expanded="false">Show its XML</button><pre class="code" id="legacy-code" hidden>${esc(new XMLSerializer().serializeToString(el))}</pre></div><div class="yield"><span>Students hand in: <b>${esc(storeOf(d, el.getAttribute('response-identifier')))}</b></span><span class="who">${ico('i-close')}unknown: the module decides</span></div></div>`;
  });
  return h;
}
function storeOf(d, rid) { const dec = [...d.dom.getElementsByTagName('qti-response-declaration')].find((x) => x.getAttribute('identifier') === rid); if (!dec) return '?'; const bt = dec.getAttribute('base-type'); return { integer: 'one whole number', string: 'one text', identifier: 'one choice', float: 'one number' }[bt] || bt; }
function bindSheetXml(d) {
  const p = $('#page [data-pci]'); if (p) { p.onkeydown = (e) => { if (e.target === p && e.key === 'Enter') { e.preventDefault(); openPane(); } }; p.ondblclick = openPane; p.onclick = (e) => { if (e.target.id === 'pci-open') return; S.sel = 'pci'; p.classList.add('is-sel'); }; }
  const ob = $('#pci-open'); if (ob) ob.onclick = openPane;
  const lx = $('#legacy-xml'); if (lx) lx.onclick = () => { const c = $('#legacy-code'); c.hidden = !c.hidden; lx.setAttribute('aria-expanded', String(!c.hidden)); lx.textContent = c.hidden ? 'Show its XML' : 'Hide its XML'; };
}
function openPane() { S.editing = 'pci'; S.markupEdit = false; render(); $('#pane-t').focus(); say('Custom question panel. Settings first; Esc or Done goes back.'); }
function closePane() { S.editing = null; render(); const p = $('#page [data-pci]'); p && p.focus(); }
function guessType(v) { if (v === 'true' || v === 'false') return 'bool'; if (/^-?\d+(\.\d+)?$/.test(v)) return 'num'; if (/^(#[0-9a-f]{3,6}|[a-z]+)$/i.test(v) && /colou?r/.test('')) return 'text'; return 'text'; }
function renderPane() {
  const host = $('#panehost'); const d = D();
  if (!S.editing || d.kind !== 'xml') { host.hidden = true; host.innerHTML = ''; return; }
  host.hidden = false; const el = pciEl(d); const orig = new DOMParser().parseFromString(d.savedXML, 'application/xml'); const oel = pciEl({ dom: orig });
  const datas = [...el.attributes].filter((a) => a.name.startsWith('data-'));
  const mods = el.getElementsByTagName('qti-interaction-modules')[0];
  const markup = el.getElementsByTagName('qti-interaction-markup')[0];
  const inner = markup ? [...markup.childNodes].map((n) => new XMLSerializer().serializeToString(n)).join('').replace(/ xmlns="http:\/\/www.imsglobal.org\/xsd\/imsqtiasi_v3p0"/g, '') : '';
  const tv = [...el.getElementsByTagName('qti-template-variable')], cv = [...el.getElementsByTagName('qti-context-variable')], ss = [...el.getElementsByTagName('qti-stylesheet')];
  const tdecl = (id) => [...d.dom.getElementsByTagName('qti-template-declaration')].some((t) => t.getAttribute('identifier') === id);
  const fileOk = (p) => /^https?:/.test(p) ? '<span class="tag warn">from the internet</span>' : PKG_FILES.includes(p.endsWith('.js') || p.endsWith('.css') ? p : p + '.js') || PKG_FILES.includes(p) ? '<span class="tag ok">in the package</span>' : '<span class="tag warn">not in the package</span>';
  const changed = changes(d);
  host.innerHTML = `<section class="pane" aria-labelledby="pane-t">
    <div class="pane-head"><button class="crumb" type="button" id="pane-back">Item text</button><span aria-hidden="true">›</span><h2 id="pane-t" tabindex="-1">Custom question: ${esc(el.getAttribute('custom-interaction-type-identifier').split(':').pop())}</h2><span class="tag">a closed box: the module draws it, the editor sets it up</span><span class="grow"></span><button class="btn" type="button" id="pane-try">${ico('i-play')}Try it</button><button class="btn primary" type="button" id="pane-done">Done</button></div>
    <div class="pane-body">
      <h3>Settings <span class="tag">${datas.length}</span></h3>
      <p class="sub">The module reads these. Their meaning comes from the module's maker; the editor only guesses the kind of value.</p>
      <table class="kv"><thead><tr><th scope="col">Setting</th><th scope="col">Value</th><th scope="col">QTI name</th><th scope="col"><span class="sr">Remove</span></th></tr></thead><tbody>
      ${datas.map((a, i) => { const t = guessType(a.value); const was = oel.getAttribute(a.name); const ch = was !== a.value; const nm = a.name.slice(5).replace(/-/g, ' '); return `<tr class="${ch ? 'changed' : ''}"><td><label for="set-${i}">${esc(nm[0].toUpperCase() + nm.slice(1))}</label>${ch ? ` <span class="tag">was ${esc(was ?? 'not set')}</span>` : ''}</td><td>${t === 'bool' ? `<select class="sel" id="set-${i}" data-attr="${a.name}" style="width:90px"><option ${a.value === 'true' ? 'selected' : ''}>true</option><option ${a.value === 'false' ? 'selected' : ''}>false</option></select>` : `<input class="${t === 'num' ? 'num' : 'inp'}" ${t === 'num' ? 'type="number"' : ''} id="set-${i}" data-attr="${a.name}" value="${esc(a.value)}">`}</td><td class="k">${esc(a.name)}</td><td><button class="lbtn icon" type="button" data-delattr="${a.name}" aria-label="Remove setting ${esc(nm)}">${ico('i-close')}</button></td></tr>`; }).join('')}
      </tbody></table>
      <div style="margin-top:6px;display:flex;gap:6px;align-items:center"><label for="newset" class="muted">New setting</label><input class="inp" id="newset" placeholder="name" style="width:140px"><input class="inp" id="newval" placeholder="value" style="width:120px" aria-label="Value of the new setting"><button class="btn" type="button" id="addset">${ico('i-plus')}Add</button></div>

      <h3>Answer <span class="tag">${esc(el.getAttribute('response-identifier'))}</span></h3>
      <p class="sub">Stored as ${esc(storeOf(d, el.getAttribute('response-identifier')))}; the correct answer and scoring are in the answer variable (Structure, step 4). The module decides what the student's answer looks like.</p>

      <h3>Module files</h3>
      <p class="sub">The type <code>${esc(el.getAttribute('custom-interaction-type-identifier'))}</code> says which question this is. The files below make it run.</p>
      ${el.hasAttribute('module') ? `<p>Module: <code>${esc(el.getAttribute('module'))}</code> <span class="qn">module</span></p>` : ''}
      ${mods ? `<table class="kv"><thead><tr><th scope="col">Module</th><th scope="col">File</th><th scope="col">Fallback file</th><th scope="col">Status</th></tr></thead><tbody>${[...mods.children].map((m, i) => `<tr><td class="k">${esc(m.getAttribute('id'))}</td><td><input class="inp" id="mod-p-${i}" data-mod="${i}" data-mattr="primary-path" value="${esc(m.getAttribute('primary-path') || '')}" aria-label="File of module ${esc(m.getAttribute('id'))}"></td><td><input class="inp" id="mod-f-${i}" data-mod="${i}" data-mattr="fallback-path" value="${esc(m.getAttribute('fallback-path') || '')}" placeholder="—" aria-label="Fallback file of module ${esc(m.getAttribute('id'))}"></td><td>${fileOk(m.getAttribute('primary-path') || '')}</td></tr>`).join('')}</tbody></table>
      <div class="fields" style="padding:6px 0 0;max-width:620px">${fld('cfg-p', 'Configuration', `<input class="inp" id="cfg-p" value="${esc(mods.getAttribute('primary-configuration') || '')}">`, fileOk(mods.getAttribute('primary-configuration') || ''), 'primary-configuration')}${fld('cfg-s', 'Fallback configuration', `<input class="inp" id="cfg-s" value="${esc(mods.getAttribute('secondary-configuration') || '')}">`, `${fileOk(mods.getAttribute('secondary-configuration') || '')} Written as secondary-configuration (ADR 0010).`, 'secondary-configuration')}</div>` : ''}

      <h3>Markup <span class="tag">${inner.trim() ? 'given to the module' : 'empty'}</span></h3>
      <p class="sub">HTML the module starts from. Most authors never change it.</p>
      ${S.markupEdit ? `<label for="markup-ta" class="sr">Markup</label><textarea class="code" id="markup-ta">${esc(inner)}</textarea><div style="margin-top:4px;display:flex;gap:6px;align-items:center"><button class="btn" type="button" id="markup-apply">Apply</button><button class="btn" type="button" id="markup-cancel">Cancel</button><span class="err" id="markup-err" style="color:var(--qe-error)"></span></div>` : `<pre class="code">${esc(inner)}</pre><button class="btn" type="button" id="markup-edit" style="margin-top:4px">Edit markup…</button>`}

      <h3>Passed to the module</h3>
      <ul class="files">${tv.map((v) => `<li>Template variable <code>${esc(v.getAttribute('template-identifier'))}</code> ${tdecl(v.getAttribute('template-identifier')) ? '<span class="tag ok">declared in the item</span>' : '<span class="tag warn">not declared (PCI-02)</span>'}</li>`).join('')}${cv.map((v) => `<li>Context <code>${esc(v.getAttribute('identifier'))}</code> ${v.getAttribute('identifier') === 'QTI_CONTEXT' ? '<span class="tag ok">built in</span>' : ''}</li>`).join('')}${ss.map((v) => `<li>Stylesheet <code>${esc(v.getAttribute('href'))}</code> ${fileOk(v.getAttribute('href'))}</li>`).join('')}</ul>
      <p class="sub">Variables are added in Structure (steps 6 and 7); here you see whether they exist.</p>

      <h3>Kept as is</h3>
      <p class="sub">Everything the editor does not show is written back unchanged: the comment in the item, the order of attributes, white space, and the old custom question below this one.</p>
    </div>
    <div class="pane-foot"><span class="sum" id="pane-sum">${changed.length ? `<b>${changed.length} change${changed.length === 1 ? '' : 's'}</b> since the last save · everything else unchanged` : 'No changes since the last save.'}</span><button class="btn" type="button" id="pane-save">${ico('i-save')}Save… (Ctrl+S)</button></div></section>`;
  bindPane(d, el);
}
function bindPane(d, el) {
  $('#pane-back').onclick = closePane; $('#pane-done').onclick = closePane;
  $('#pane-try').onclick = () => say('Try it loads modules/fraction-grid.js in the player (sandboxed). The prototype has no player; in the app this opens the question as a student.');
  $('#pane-save').onclick = () => saveDoc();
  $$('[data-attr]').forEach((inp) => inp.onchange = () => { snap(); el.setAttribute(inp.dataset.attr, inp.value); afterPci(inp.id); say(`${inp.dataset.attr.slice(5)} set to ${inp.value}.`); });
  $$('[data-delattr]').forEach((b) => b.onclick = () => { snap(); el.removeAttribute(b.dataset.delattr); afterPci('newset'); say(`Setting ${b.dataset.delattr.slice(5)} removed. Ctrl+Z brings it back.`); });
  $('#addset').onclick = () => { const n = $('#newset').value.trim().toLowerCase().replace(/^data-/, '').replace(/[^a-z0-9-]+/g, '-'); const v = $('#newval').value; if (!n) { say('Type a name for the setting.'); $('#newset').focus(); return; } snap(); el.setAttribute('data-' + n, v); afterPci('newset'); say(`Setting ${n} added.`); };
  $$('[data-mod]').forEach((inp) => inp.onchange = () => { snap(); const m = el.getElementsByTagName('qti-interaction-module')[+inp.dataset.mod]; if (inp.value.trim()) m.setAttribute(inp.dataset.mattr, inp.value.trim()); else m.removeAttribute(inp.dataset.mattr); afterPci(inp.id); });
  const mods = el.getElementsByTagName('qti-interaction-modules')[0];
  [['cfg-p', 'primary-configuration'], ['cfg-s', 'secondary-configuration']].forEach(([id, a]) => { const i = $('#' + id); if (i) i.onchange = () => { snap(); if (i.value.trim()) mods.setAttribute(a, i.value.trim()); else mods.removeAttribute(a); afterPci(id); }; });
  const me = $('#markup-edit'); if (me) me.onclick = () => { S.markupEdit = true; renderPane(); $('#markup-ta').focus(); };
  const mc = $('#markup-cancel'); if (mc) mc.onclick = () => { S.markupEdit = false; renderPane(); $('#markup-edit').focus(); };
  const ma = $('#markup-apply'); if (ma) ma.onclick = () => {
    const src = $('#markup-ta').value; const frag = new DOMParser().parseFromString(`<x xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0">${src}</x>`, 'application/xml');
    const err = frag.getElementsByTagName('parsererror')[0];
    if (err) { $('#markup-err').textContent = 'Not applied: this is not well-formed. ' + (err.textContent.split('\n')[0] || '').slice(0, 120); $('#markup-ta').setAttribute('aria-invalid', 'true'); $('#markup-ta').focus(); say('Not applied: the markup is not well-formed.'); return; }
    snap(); const m = el.getElementsByTagName('qti-interaction-markup')[0]; while (m.firstChild) m.removeChild(m.firstChild); [...frag.documentElement.childNodes].forEach((n) => m.appendChild(d.dom.importNode(n, true)));
    S.markupEdit = false; afterPci(null); $('#markup-edit').focus(); say('Markup applied.');
  };
  $('#panehost').onkeydown = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && $('#scrim').hidden) { e.preventDefault(); if (S.markupEdit) { S.markupEdit = false; renderPane(); $('#markup-edit').focus(); } else closePane(); } };
}
function afterPci(focusId) { const a = document.activeElement; renderPane(); renderProblems(); renderTabs(); if (S.view === 'xml') $('#altview').innerHTML = `<pre>${esc(docXML(D()))}</pre>`; const f = focusId && $('#' + focusId); if (f) f.focus(); }
function changes(d) {
  const a = d.savedXML.split('\n'), b = serialize(d.dom).split('\n'); const out = [];
  const n = Math.max(a.length, b.length); for (let i = 0; i < n; i++) if (a[i] !== b[i]) out.push({ line: i + 1, was: a[i], now: b[i] });
  return out;
}
function saveDoc() {
  const d = D();
  if (d.kind !== 'xml') { d.saved = true; renderTabs(); say(`Saved ${d.title}. ${problems(d).filter((p) => p.sev === 'e').length ? 'With open errors: export stays blocked until they are fixed (ADR 0013).' : ''}`); return; }
  const ch = changes(d); const total = serialize(d.dom).split('\n').length;
  if (!ch.length) { say('Nothing to save: no changes.'); return; }
  const html = `<div class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh" id="dlg-t">Save “${esc(d.title)}”</div><div class="db">
    <p style="margin:0"><b>${ch.length} line${ch.length === 1 ? '' : 's'} change${ch.length === 1 ? 's' : ''}</b>; the other ${total - ch.length} lines stay exactly as they were, including the comment, the attribute order and the old custom question.</p>
    <pre class="diff" aria-label="Changes">${ch.map((c) => `line ${c.line}\n<span class="del">− ${esc((c.was || '').trim())}</span>\n<span class="add">+ ${esc((c.now || '').trim())}</span>`).join('\n')}</pre></div>
    <div class="df"><button class="btn" type="button" id="dlg-cancel">Cancel</button><button class="btn primary" type="button" id="dlg-ok">Save</button></div></div>`;
  openDialog(html);
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => { d.savedXML = serialize(d.dom); d.saved = true; closeDialog(); renderPane(); renderTabs(); S.done.p6 = true; renderPath(); const s = $('#pane-save') || $('#page [data-pci]'); s && s.focus(); say(`Saved. ${ch.length} line changed, ${total - ch.length} unchanged.`); };
  $('#dlg-ok').focus();
}

// ---------- XML for documents 1 and 2 ----------
const xa = (n, v) => v === '' || v == null ? '' : ` ${n}="${esc(v)}"`;
function docXML(d) {
  if (d.kind === 'xml') return serialize(d.dom);
  const os = objs(d); const decl = []; const outs = ['  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">\n    <qti-default-value><qti-value>0</qti-value></qti-default-value>\n  </qti-outcome-declaration>'];
  const ch = d.blocks.find((b) => b.t === 'choice');
  if (ch) decl.push(`  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">\n    <qti-correct-response><qti-value>${'ABCD'[ch.correct]}</qti-value></qti-correct-response>\n  </qti-response-declaration>`);
  os.forEach((o) => {
    const bt = { slider: sliderBase(o), media: 'integer', drawing: 'file', upload: 'file', ea: 'boolean' }[o.type];
    decl.push(`  <qti-response-declaration identifier="${o.rid}" cardinality="single" base-type="${bt}">${o.type === 'slider' && o.key != null ? `\n    <qti-correct-response><qti-value>${o.key}</qti-value></qti-correct-response>\n  ` : ''}</qti-response-declaration>`);
    if (o.score && (o.score.who === 'person' || o.score.who === 'system')) outs.push(`  <qti-outcome-declaration identifier="SCORE_${o.rid}" cardinality="single" base-type="float" external-scored="${o.score.who === 'person' ? 'human' : 'externalMachine'}" normal-maximum="${o.score.points}"/>`);
    if (o.type === 'ea' && o.action === 'hint') outs.push('  <qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>');
  });
  const I = '    ';
  const body = d.blocks.map((b) => {
    if (b.t === 'h') return `${I}<h2>${esc(b.text)}</h2>`;
    if (b.t === 'p') { let s = `${I}<p>${esc(b.text)}${b.ea ? `<qti-end-attempt-interaction response-identifier="${b.ea.rid}" title="${esc(b.ea.title)}" count-attempt="${b.ea.count}"/>` : ''}</p>`; if (b.ea && b.ea.action === 'hint') s += `\n${I}<qti-feedback-block outcome-identifier="FEEDBACK" identifier="HINT" show-hide="show">\n${I}  <qti-content-body><p>${esc(b.ea.hint)}</p></qti-content-body>\n${I}</qti-feedback-block>`; return s; }
    if (b.t === 'choice') return `${I}<qti-choice-interaction response-identifier="RESPONSE" max-choices="1">\n${I}  <qti-prompt>${esc(b.prompt)}</qti-prompt>\n${b.answers.map((a, i) => `${I}  <qti-simple-choice identifier="${'ABCD'[i]}">${esc(a)}</qti-simple-choice>`).join('\n')}\n${I}</qti-choice-interaction>`;
    const o = b.o; const pr = o.prompt.trim() ? `\n${I}  <qti-prompt>${esc(o.prompt.trim())}</qti-prompt>` : '';
    const cls = xa('class', o.extraClass.trim()) + xa('id', o.idAttr); const m = /^([a-z0-9_-]+)=(.*)$/i.exec(o.data.trim()); const dat = m ? xa('data-' + m[1].replace(/^data-/, ''), m[2]) : '';
    let s = '';
    if (o.type === 'slider') s = `${I}<qti-slider-interaction response-identifier="${o.rid}" lower-bound="${o.lo}" upper-bound="${o.hi}"${o.step !== 1 ? ` step="${o.step}"` : ''}${o.stepLabel ? ' step-label="true"' : ''} orientation="${o.orient}"${o.reverse ? ' reverse="true"' : ''}${cls}${dat}>${pr}${pr ? `\n${I}` : ''}</qti-slider-interaction>`;
    if (o.type === 'media') {
      const tr = o.tracks.map((t) => `\n${I}    <track kind="${t.kind}" src="media/${esc(t.src)}" srclang="${esc(t.srclang)}"${xa('label', t.label)}${t.def ? ' default="default"' : ''}/>`).join('');
      const el = o.kind === 'video' ? `<video controls="controls" width="${o.w}" height="${o.h}">` : '<audio controls="controls">';
      s = `${I}<qti-media-interaction response-identifier="${o.rid}" autostart="${o.autostart}"${o.minPlays ? ` min-plays="${o.minPlays}"` : ''}${o.maxPlays ? ` max-plays="${o.maxPlays}"` : ''}${o.loop ? ' loop="true"' : ''}${xa('coords', o.coords)}${cls}${dat}>${pr}\n${I}  ${el}\n${I}    <source src="media/${esc(o.file)}" type="${o.mime}"/>${tr}\n${I}  </${o.kind}>\n${I}</qti-media-interaction>`;
    }
    if (o.type === 'drawing') s = `${I}<qti-drawing-interaction response-identifier="${o.rid}"${cls}${dat}>${pr}\n${I}  <img src="images/${PICS[o.pic.key].file}" alt="${esc(o.pic.alt)}" width="${o.pic.w}" height="${o.pic.h}"${o.pic.alt ? '' : ' data-qte-needs-description="true"'}/>\n${I}</qti-drawing-interaction>`;
    if (o.type === 'upload') { const ty = o.types.concat(o.other ? [o.other] : []).join(' '); s = `${I}<qti-upload-interaction response-identifier="${o.rid}"${xa('type', ty)}${cls}${dat}>${pr}${pr ? `\n${I}` : ''}</qti-upload-interaction>`; }
    if (o.score && o.score.who === 'person' && o.score.instr.trim()) s += `\n${I}<qti-rubric-block use="scoring" view="scorer">\n${I}  <qti-content-body><p>${esc(o.score.instr.trim())}</p></qti-content-body>\n${I}</qti-rubric-block>`;
    return s;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="${d.ident}" title="${esc(d.title)}" adaptive="${!!d.adaptive}" time-dependent="false" xml:lang="en">
${decl.join('\n')}${decl.length ? '\n' : ''}${outs.join('\n')}
  <qti-item-body>
${body}
  </qti-item-body>
${rpXML(d)}</qti-assessment-item>
`;
}
function rpXML(d) {
  const os = objs(d); const ch = d.blocks.find((b) => b.t === 'choice'); const ea = os.find((o) => o.type === 'ea');
  const add1 = (cond) => `<qti-response-condition>\n      <qti-response-if>\n        ${cond}\n        <qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-base-value base-type="float">1</qti-base-value></qti-sum></qti-set-outcome-value>\n      </qti-response-if>\n    </qti-response-condition>`;
  const rules = [];
  os.filter((o) => o.type === 'slider' && o.score.who === 'auto' && o.key != null).forEach((o) => {
    const bt = sliderBase(o);
    rules.push(add1(o.tol ? `<qti-and><qti-gte><qti-variable identifier="${o.rid}"/><qti-base-value base-type="${bt}">${o.key - o.tol}</qti-base-value></qti-gte><qti-lte><qti-variable identifier="${o.rid}"/><qti-base-value base-type="${bt}">${o.key + o.tol}</qti-base-value></qti-lte></qti-and>` : `<qti-match><qti-variable identifier="${o.rid}"/><qti-correct identifier="${o.rid}"/></qti-match>`));
  });
  if (ch && !ea) rules.push(add1('<qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>'));
  if (ch && ea) {
    const fin = d.adaptive ? '\n        <qti-set-outcome-value identifier="completionStatus"><qti-base-value base-type="identifier">completed</qti-base-value></qti-set-outcome-value>' : '';
    const fbReset = ea.action === 'hint' ? '    <qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">NOHINT</qti-base-value></qti-set-outcome-value>\n' : '';
    const onPress = ea.action === 'hint' ? `<qti-set-outcome-value identifier="FEEDBACK"><qti-base-value base-type="identifier">HINT</qti-base-value></qti-set-outcome-value>` : `<qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value>`;
    rules.push(`${fbReset ? fbReset.trimStart() : ''}${fbReset ? '    ' : ''}<qti-response-condition>\n      <qti-response-if>\n        <qti-variable identifier="${ea.rid}"/>\n        ${onPress}\n      </qti-response-if>\n      <qti-response-else>\n        <qti-response-condition>\n          <qti-response-if>\n            <qti-match><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-match>\n            <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>\n          </qti-response-if>\n          <qti-response-else>\n            <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value>\n          </qti-response-else>\n        </qti-response-condition>${fin}\n      </qti-response-else>\n    </qti-response-condition>`);
  }
  return rules.length ? `  <qti-response-processing>\n    ${rules.join('\n    ')}\n  </qti-response-processing>\n` : '';
}

// ---------- render ----------
function renderTabs() {
  $('#doctabs').innerHTML = S.docs.map((d, i) => { const dirty = d.kind === 'xml' ? changes(d).length > 0 : !d.saved; return `<button class="doctab" role="tab" type="button" aria-selected="${i === S.cur}" tabindex="${i === S.cur ? 0 : -1}" data-doc="${i}">${esc(d.title)}${dirty ? ' •' : ''}</button>`; }).join('');
  $$('#doctabs [data-doc]').forEach((t) => { t.onclick = () => switchDoc(+t.dataset.doc); t.onkeydown = (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const n = (S.cur + (e.key === 'ArrowRight' ? 1 : -1) + S.docs.length) % S.docs.length; switchDoc(n); $(`#doctabs [data-doc="${n}"]`).focus(); } }; });
  $('#wintitle').textContent = `${D().title} — Our town project — QTI Editor`;
}
function switchDoc(i) { closePop(); S.cur = i; S.sel = null; S.editing = null; S.trying = null; render(); }
function renderPath() {
  const d1 = S.docs[0], d2 = S.docs[1]; const o1 = objs(d1); const dd = S.done;
  dd.p1 = dd.p1 || o1.some((o) => o.type === 'slider' && o.lo === 0 && o.hi === 100 && o.step === 5 && o.key != null);
  dd.p2 = dd.p2 || o1.some((o) => o.type === 'media' && o.kind === 'audio' && o.maxPlays === 2 && o.tracks.length);
  dd.p3 = dd.p3 || o1.some((o) => o.type === 'drawing' && o.pic && o.pic.key === 'floorplan' && o.pic.alt && (o.score.who === 'person' || o.score.who === 'system') && o.score.instr.trim());
  dd.p4 = dd.p4 || o1.some((o) => o.type === 'upload' && o.types.length === 1 && o.types[0] === 'application/pdf');
  dd.p5 = dd.p5 || (objs(d2).some((o) => o.type === 'ea' && o.title === 'Show hint' && o.hint.trim()) && d2.adaptive);
  $$('#path li').forEach((li) => li.classList.toggle('done', !!dd[li.dataset.s]));
}
function render() {
  const act = document.activeElement; const fid = act && act.id;
  renderTabs(); renderSheet(); renderCtx();
  $('#page').hidden = !!S.editing || S.view !== 'page';
  $('#desk').classList.toggle('editing', !!S.editing && S.view === 'page');
  if (S.view === 'page') renderPane(); else $('#panehost').hidden = true;
  const av = $('#altview'); av.hidden = S.view !== 'xml'; if (S.view === 'xml') av.innerHTML = `<pre id="xmlpre">${esc(docXML(D()))}</pre>`;
  renderProps(); renderProblems(); renderPath();
  if (fid && document.activeElement === document.body && $('#' + fid)) $('#' + fid).focus();
}

// ---------- global wiring ----------
function wire() {
  $('#insq').onclick = (e) => menuAt(e.currentTarget, galleryHTML(), insertQuestion);
  $('#savebtn').onclick = saveDoc;
  $$('[data-view]').forEach((b) => b.onclick = () => { S.view = b.dataset.view; $$('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); render(); b.focus(); });
  $('[data-cmd="showqn"]').onclick = (e) => { const on = !$('#win').classList.contains('show-qn'); $('#win').classList.toggle('show-qn', on); e.currentTarget.setAttribute('aria-pressed', String(on)); };
  $('#sb-probs').onclick = () => { const f = $('#problems li'); f && f.focus(); };
  $$('.ptab').forEach((t) => t.onclick = () => { $$('.ptab').forEach((x) => { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !on; }); });
  const tb = $('#toolbar');
  tb.onkeydown = (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; const bs = $$('button', tb); const i = bs.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); const n = bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length]; bs.forEach((b) => b.tabIndex = -1); n.tabIndex = 0; n.focus(); };
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); if ($('#scrim').hidden) saveDoc(); return; }
    if (e.key === 'F2' && e.ctrlKey && e.shiftKey) { e.preventDefault(); if (S.sel && findObj(S.sel)) toggleTry(S.sel); return; }
    if (e.key === 'Escape' && S.menu) { closeMenu(true); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && $('#scrim').hidden) { const t = e.target; if (!(t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) { e.preventDefault(); undo(); } }
  });
  document.addEventListener('pointerdown', (e) => { if (S.menu && !S.menu.el.contains(e.target) && e.target !== S.menu.anchor) closeMenu(); if (S.pop && !e.target.closest('#eapop, .eachip')) { closePop(); } });
  $('#fillone').onclick = () => FILL[$('#fillsel').value]();
  $('#fillall').onclick = () => { ['1', '2', '3', '4', '5', '6'].forEach((k) => FILL[k]()); switchDoc(0); say('All six paths filled in.'); };
}

// ---------- demo fills (same functions as the UI) ----------
function addTo0(o) { const d = S.docs[0]; d.blocks.push({ t: 'obj', o }); }
const FILL = {
  1() { switchDoc(0); snap(); const o = newObj('slider', S.docs[0]); Object.assign(o, { prompt: 'About what percentage of the houses in your street have solar panels?', hi: 100, step: 5, val: 30, key: 30, tol: 5 }); addTo0(o); S.sel = o.id; render(); },
  2() { switchDoc(0); snap(); const o = newObj('media', S.docs[0]); Object.assign(o, { prompt: 'Listen to the baker. You may listen twice.', file: AUDIO[0].file, kind: 'audio', mime: AUDIO[0].mime, len: AUDIO[0].len, maxPlays: 2, tracks: [{ src: VTT[0].file, kind: 'captions', srclang: 'en', label: 'English', def: true }] }); addTo0(o); S.sel = o.id; render(); },
  3() { switchDoc(0); snap(); const o = newObj('drawing', S.docs[0]); Object.assign(o, { prompt: 'Draw the quickest way from the front door to the kitchen.', pic: { key: 'floorplan', alt: 'Floor plan of a flat with a kitchen, living room, bedroom and bathroom; the front door is at the bottom left', w: 400, h: 260 } }); o.score.instr = '2 points: one unbroken line from the front door to the kitchen through doorways. 1 point: reaches the kitchen but crosses a wall.'; addTo0(o); S.sel = o.id; render(); },
  4() { switchDoc(0); snap(); const o = newObj('upload', S.docs[0]); Object.assign(o, { prompt: 'Hand in your report about the street as a PDF.' }); o.score.instr = 'Use the report rubric in the course guide.'; o.score.points = 10; addTo0(o); S.sel = o.id; render(); },
  5() { switchDoc(1); const d = S.docs[1]; const b = d.blocks.find((x) => x.cursor); if (!b.ea) { snap(); const o = newObj('ea', d); o.hint = 'It lies on the river Tagus, near the coast.'; b.ea = o; d.adaptive = true; } render(); },
  6() { switchDoc(2); const d = S.docs[2]; const el = pciEl(d); snap(); el.setAttribute('data-rows', '3'); el.setAttribute('data-columns', '3'); d.savedXML = serialize(d.dom); S.done.p6 = true; render(); },
};

initState(); wire(); render();
