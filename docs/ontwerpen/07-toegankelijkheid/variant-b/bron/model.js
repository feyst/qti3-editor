// Step 7, variant B "Review, as in Word". Model, XML, the accessibility check and what read-aloud says.
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const XSD = 'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd';
const MATHNS = 'http://www.w3.org/1998/Math/MathML';
const escX = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The 15 fixed supports (impl appendix A, info§5.26.1), in teacher words.
const SUPPORTS = [
  // id, name, kind (file|text), group, mime hint
  ['sign-language', 'Sign language video', 'file', 'Watch or listen', 'video'],
  ['audio-description', 'Audio description', 'file', 'Watch or listen', 'audio'],
  ['transcript', 'Transcript', 'text', 'Watch or listen'],
  ['simplified-language-portions', 'Simpler wording', 'text', 'Read'],
  ['additional-directions', 'Extra instructions', 'text', 'Read'],
  ['keyboard-directions', 'Keyboard instructions', 'text', 'Read'],
  ['linguistic-guidance', 'Language help', 'text', 'Read'],
  ['long-description', 'Long description', 'text', 'Read'],
  ['spoken', 'Text to read aloud instead', 'text', 'Read'],
  ['glossary-on-screen', 'Glossary definition', 'text', 'Words'],
  ['keyword-translation', 'Translation', 'text', 'Words'],
  ['braille', 'Braille', 'text', 'Other formats'],
  ['tactile', 'Tactile version', 'text', 'Other formats'],
  ['high-contrast', 'High-contrast version', 'file', 'Other formats', 'image'],
  ['simplified-graphics', 'Simpler picture', 'file', 'Other formats', 'image'],
];
const SUP = (id) => SUPPORTS.find((s) => s[0] === id) || [id, id.replace(/^ext:/, '') + ' (own support)', 'text', 'Own'];
const PACKAGE = [
  ['media/bike.png', 'image/png'], ['media/anna-ngt.mp4', 'video/mp4'], ['media/anna-asl.mp4', 'video/mp4'],
  ['media/anna-description.mp3', 'audio/mpeg'], ['media/bike-high-contrast.png', 'image/png'],
];
const mimeOf = (href) => (PACKAGE.find((p) => p[0] === href) || [href, /\.mp4$/.test(href) ? 'video/mp4' : /\.mp3$/.test(href) ? 'audio/mpeg' : /\.png$/.test(href) ? 'image/png' : 'application/octet-stream'])[1];
const LANGS = [['', 'Not set'], ['en', 'English'], ['nl', 'Dutch'], ['es', 'Spanish'], ['ar', 'Arabic'], ['pl', 'Polish'], ['tr', 'Turkish'], ['uk', 'Ukrainian']];
const langName = (c) => (LANGS.find((l) => l[0] === c) || [c, c])[1];

function initItem() {
  return {
    id: 'average-speed', title: 'Average speed', lang: '',
    blocks: [
      { id: 'p1', k: 'p', segs: [{ t: 'Anna cycles 12 km to school. The trip takes 0.5 hours.' }] },
      { id: 'img1', k: 'img', src: 'media/bike.png', alt: '', state: 'needs', w: 180, h: 110 },
      { id: 'p2', k: 'p', segs: [{ t: 'Her average speed is the distance divided by the time: ' }, { math: true }, { t: '.' }] },
      { id: 'q1', k: 'choice', segs: [{ t: 'What is Anna’s average speed in km/h?' }], choices: [[{ t: '24 km/h' }], [{ t: '6 km/h' }], [{ t: '12.5 km/h' }]] },
      { id: 'p3', k: 'p', segs: [{ t: 'Tip: the average speed tells you how far you go in one hour.' }] },
    ],
    catalogs: [], // {id, cards: [{support, lang, html, files: [href], entries: [{lang, def, html, data}]}]}
    mat: { calc: '', calcDesc: '', rule: null, prot: null, digital: [], physical: [] },
  };
}
const allSegs = (b) => [...(b.segs || []), ...(b.choices || []).flat()];
const segText = (s) => (s.math ? 'v = s / t' : s.t);
const blockText = (b) => b.segs ? b.segs.map(segText).join('') : '';
const BLOCKNAME = (b, it) => { if (b.k === 'img') return 'the picture'; if (b.k === 'choice') return 'question 1'; const n = it.blocks.filter((x) => x.k === 'p').indexOf(b) + 1; return `paragraph ${n}`; };
const catById = (it, id) => it.catalogs.find((c) => c.id === id);

// ---------- read aloud: what it will say ----------
// mode: 'computer-read-aloud' | 'screen-reader'
const suppressed = (tts, mode) => tts === 'all' || tts === mode;
const ORD = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', 10: 'tenth', 12: 'twelfth' };
const LETTER = (ch) => (ch === '/' ? 'slash' : ch === '.' ? 'point' : ch);
function sayAs(text, how) {
  if (how === 'characters') return [...text.replace(/\s/g, '')].map(LETTER).join(' ');
  if (how === 'telephone') return [...text.replace(/\D/g, '')].join(' ');
  if (how === 'ordinal') return ORD[+text] || `${text}th`;
  return text; // cardinal, date, time: the voice reads it as a number, date or time
}
function spokenSeg(s, mode, notes) {
  if (s.math) { if (s.tts && suppressed(s.tts, mode)) { notes.push('formula skipped (not read aloud)'); return null; } return s.alabel || 'v equals s divided by t'; }
  if (s.tts && suppressed(s.tts, mode)) { notes.push(`“${s.t}” skipped`); return null; }
  let t = s.t; const x = s.ssml || {};
  if (x.sub) t = x.sub.alias;
  else if (x['say-as']) t = sayAs(t, x['say-as']['interpret-as']);
  if (x.phoneme) notes.push(`“${s.t}” has a pronunciation (${x.phoneme.alphabet}: ${x.phoneme.ph}); browser voices ignore it, players with SSML voices use it`);
  if (x.break) t = ` … ${t}`;
  return t;
}
function speech(it, mode = 'computer-read-aloud', profile = null) {
  const out = []; // {from, text, skipped, why, rate}
  for (const b of it.blocks) {
    const name = BLOCKNAME(b, it);
    if (b.tts && suppressed(b.tts, mode)) { out.push({ from: b.id, skipped: true, why: `${name}: not read aloud` }); continue; }
    if (b.aria && b.aria.hidden && mode === 'screen-reader') { out.push({ from: b.id, skipped: true, why: `${name}: hidden from screen readers` }); continue; }
    const spokenCard = profile && profile.spoken && b.cat && (catById(it, b.cat) || { cards: [] }).cards.find((c) => c.support === 'spoken');
    if (spokenCard) { out.push({ from: b.id, text: spokenCard.html, why: 'its “text to read aloud instead”' }); continue; }
    if (b.k === 'img') {
      if (b.state === 'decorative') out.push({ from: b.id, skipped: true, why: 'decorative picture: skipped' });
      else if (b.state === 'needs') out.push({ from: b.id, skipped: true, why: 'picture without a description: nothing to say' });
      else out.push({ from: b.id, text: `Picture: ${b.alt}` });
      continue;
    }
    const notes = []; let rate = 1;
    const parts = b.segs.map((s) => { if (s.ssml && s.ssml.prosody) rate = { 'x-slow': 0.6, slow: 0.8, medium: 1, fast: 1.25, 'x-fast': 1.5 }[s.ssml.prosody.rate] || 1; return spokenSeg(s, mode, notes); }).filter((x) => x !== null);
    let text = parts.join('').replace(/\s+/g, ' ').trim();
    if (b.k === 'choice') text += ' ' + b.choices.map((c, i) => `Answer ${'ABC'[i]}: ${c.map((x) => spokenSeg(x, mode, notes)).filter((x) => x !== null).join('')}.`).join(' ');
    out.push({ from: b.id, text, rate, notes });
  }
  return out;
}
const speechText = (list) => list.filter((u) => !u.skipped).map((u) => u.text).join(' ');

// ---------- accessibility check ----------
// sev: e (error), w (warning), t (tip); act: recommended action
function a11yCheck(it) {
  const out = [];
  it.blocks.forEach((b) => {
    if (b.k === 'img' && b.state === 'needs') out.push({ sev: 'e', rule: 'ALT-01', text: 'The picture has no description yet. Students who cannot see it get nothing.', at: b.id, acts: [['describe', 'Add a description'], ['decorative', 'Mark as decorative']] });
    allSegs(b).forEach((s) => { if (s.math && !s.alabel && !s.tts) out.push({ sev: 't', rule: 'tip', text: 'The formula is read the way the player reads MathML. Say how it should sound, or let it be skipped.', at: b.id, acts: [['mathlabel', 'Say how it sounds'], ['mathskip', 'Don’t read it aloud']] }); });
    if (b.cat && !catById(it, b.cat)) out.push({ sev: 'e', rule: 'CAT-01', text: `${BLOCKNAME(b, it)} points to alternatives that do not exist.`, at: b.id, acts: [['unlink', 'Remove the link']] });
    allSegs(b).forEach((s) => { if (s.cat && !catById(it, s.cat)) out.push({ sev: 'e', rule: 'CAT-01', text: `“${s.t}” points to alternatives that do not exist.`, at: b.id, acts: [] }); });
    if (b.aria && b.aria.describedby && !it.blocks.some((x) => x.id === b.aria.describedby)) out.push({ sev: 'e', rule: 'IDREF-01', text: `${BLOCKNAME(b, it)} is described by something that is gone.`, at: b.id, acts: [] });
  });
  it.catalogs.forEach((c) => {
    if (!c.cards.length) out.push({ sev: 'w', rule: 'CAT (proposal)', text: 'A set of alternatives has no content.', at: refOf(it, c.id), acts: [] });
    c.cards.forEach((k) => {
      const nm = SUP(k.support)[1];
      if (SUP(k.support)[2] === 'file' && !(k.files || []).length && !k.html) out.push({ sev: 'w', rule: 'CAT (proposal)', text: `${nm}: no file chosen yet.`, at: refOf(it, c.id), acts: [] });
      (k.files || []).forEach((f) => { if (!PACKAGE.some((p) => p[0] === f)) out.push({ sev: 'e', rule: 'CAT-03', text: `${f} is not in the package.`, at: refOf(it, c.id), acts: [] }); });
      if (k.entries && k.entries.filter((e) => e.def).length > 1) out.push({ sev: 'e', rule: 'CAT-02', text: `${nm}: only one language can be the default.`, at: refOf(it, c.id), acts: [] });
      if (k.entries && k.entries.some((e) => !e.lang)) out.push({ sev: 'w', rule: 'LANG (proposal)', text: `${nm}: a version has no language.`, at: refOf(it, c.id), acts: [] });
    });
  });
  // glossary words used elsewhere without the link
  it.catalogs.forEach((c) => { const word = glossWord(it, c.id); if (!word) return; const unl = it.blocks.filter((b) => allSegs(b).some((s) => !s.cat && !s.math && s.t.toLowerCase().includes(word.toLowerCase()))).length; if (unl) out.push({ sev: 't', rule: 'tip', text: `“${word}” appears ${unl} more time${unl === 1 ? '' : 's'} without the glossary.`, at: refOf(it, c.id), acts: [['linkall', 'Link every “' + word + '”', c.id]] }); });
  if (!it.lang) out.push({ sev: 'w', rule: 'LANG (proposal)', text: 'The language of the question is not set. Read-aloud voices and braille need it.', at: 'item', acts: [['setlang', 'Set language: English']] });
  return out;
}
function refOf(it, catId) { for (const b of it.blocks) { if (b.cat === catId) return b.id; if (allSegs(b).some((s) => s.cat === catId)) return b.id; } return 'item'; }
function glossWord(it, catId) { const c = catById(it, catId); if (!c || !c.cards.some((k) => k.support === 'glossary-on-screen')) return ''; for (const b of it.blocks) for (const s of allSegs(b)) if (s.cat === catId) return s.t; return ''; }

// ---------- XML ----------
function ssmlAttr(x) { return ` data-ssml='${JSON.stringify(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '&apos;')}'`; }
function attrs(o, inline) {
  let a = '';
  if (o.id && !inline) a += ` id="${o.id}"`;
  if (o.lang) a += ` lang="${o.lang}"`;
  if (o.cat) a += ` data-catalog-idref="${o.cat}"`;
  if (o.tts) a += ` data-qti-suppress-tts="${o.tts}"`;
  if (o.ssml && Object.keys(o.ssml).length) a += ssmlAttr(o.ssml);
  if (o.kw) a += ' class="qti-keyword-emphasis"';
  const r = o.aria || {};
  if (r.label) a += ` aria-label="${escX(r.label)}"`;
  if (r.describedby) a += ` aria-describedby="${r.describedby}"`;
  if (r.live) a += ` aria-live="${r.live}"`;
  if (r.hidden) a += ' aria-hidden="true"';
  if (r.role) a += ` role="${r.role}"`;
  if (o.crole) a += ` data-qti-a11y-content-role="${o.crole}"`;
  return a;
}
const MATH = `<math xmlns="${MATHNS}"><mi>v</mi><mo>=</mo><mfrac><mi>s</mi><mi>t</mi></mfrac></math>`;
function segXML(s) {
  if (s.math) { const a = attrs({ tts: s.tts, aria: s.alabel ? { label: s.alabel } : {} }, true); return a ? `<span${a}>${MATH}</span>` : MATH; }
  const a = attrs(s, true); return a ? `<span${a}>${escX(s.t)}</span>` : escX(s.t);
}
function blockXML(b, I) {
  if (b.k === 'p') return `${I}<p${attrs(b)}>${b.segs.map(segXML).join('')}</p>`;
  if (b.k === 'img') return `${I}<p><img${attrs(b)} src="${b.src}" alt="${escX(b.state === 'described' ? b.alt : '')}" width="${b.w}" height="${b.h}"${b.state === 'needs' ? ' data-qte-needs-description="true"' : ''}/></p>`;
  return `${I}<qti-choice-interaction${attrs(b)} response-identifier="RESPONSE" max-choices="1">\n${I}  <qti-prompt>${b.segs.map(segXML).join('')}</qti-prompt>\n${b.choices.map((c, i) => `${I}  <qti-simple-choice identifier="${'ABC'[i]}">${c.map(segXML).join('')}</qti-simple-choice>`).join('\n')}\n${I}</qti-choice-interaction>`;
}
function cardXML(k, I) {
  const lang = k.lang ? ` xml:lang="${k.lang}"` : '';
  const body = (x, ind) => `${x.html ? `${ind}<qti-html-content>${escX(x.html)}</qti-html-content>\n` : ''}${(x.files || []).map((f) => `${ind}<qti-file-href mime-type="${mimeOf(f)}">${escX(f)}</qti-file-href>\n`).join('')}`;
  if (k.entries && k.entries.length) return `${I}<qti-card support="${k.support}"${lang}>\n${k.entries.map((e) => `${I}  <qti-card-entry${e.lang ? ` xml:lang="${e.lang}"` : ''}${e.def ? ' default="true"' : ''}${Object.entries(e.data || {}).map(([n, v]) => ` data-${n}="${escX(v)}"`).join('')}>\n${body(e, I + '    ')}${I}  </qti-card-entry>\n`).join('')}${I}</qti-card>`;
  return `${I}<qti-card support="${k.support}"${lang}>\n${body(k, I + '  ')}${I}</qti-card>`;
}
function matXML(m, I) {
  const parts = [];
  if (m.calc) parts.push(`${I}  <qti-calculator>\n${I}    <qti-calculator-type>${m.calc}</qti-calculator-type>\n${I}    <qti-description>${escX(m.calcDesc || `${m.calc[0].toUpperCase() + m.calc.slice(1)} calculator`)}</qti-description>\n${I}  </qti-calculator>`);
  if (m.rule) { const r = m.rule; const sys = r.sys === 'us' ? 'us' : 'si'; parts.push(`${I}  <qti-rule>\n${I}    <qti-description>${escX(r.desc || 'Ruler')}</qti-description>\n${I}    <qti-rule-system-${sys}>\n${I}      <qti-minimum-length>${r.min}</qti-minimum-length>\n${r.minor ? `${I}      <qti-minor-increment unit="${r.minorUnit}">${r.minor}</qti-minor-increment>\n` : ''}${I}      <qti-major-increment unit="${r.majorUnit}">${r.major}</qti-major-increment>\n${I}    </qti-rule-system-${sys}>\n${I}  </qti-rule>`); }
  if (m.prot) { const p = m.prot; parts.push(`${I}  <qti-protractor>\n${I}    <qti-description>${escX(p.desc || 'Protractor')}</qti-description>\n${I}    <qti-increment-us>\n${p.minor ? `${I}      <qti-minor-increment unit="Degree">${p.minor}</qti-minor-increment>\n` : ''}${I}      <qti-major-increment unit="Degree">${p.major}</qti-major-increment>\n${I}    </qti-increment-us>\n${I}  </qti-protractor>`); }
  m.digital.forEach((d) => parts.push(`${I}  <qti-digital-material mime-type="${mimeOf(d.href)}" label="${escX(d.label)}">\n${I}    <qti-file-href>${escX(d.href)}</qti-file-href>\n${I}  </qti-digital-material>`));
  m.physical.forEach((t) => parts.push(`${I}  <qti-physical-material>${escX(t)}</qti-physical-material>`));
  return parts.length ? `${I}<qti-companion-materials-info>\n${parts.join('\n')}\n${I}</qti-companion-materials-info>\n` : '';
}
function itemXML(it = S.item) {
  const I = '  ';
  const cats = it.catalogs.filter((c) => c.cards.length);
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="${NS} ${XSD}" identifier="${it.id}" title="${escX(it.title)}"${it.lang ? ` xml:lang="${it.lang}"` : ''} adaptive="false" time-dependent="false">
${I}<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
${I}${I}<qti-correct-response><qti-value>A</qti-value></qti-correct-response>
${I}</qti-response-declaration>
${I}<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" normal-maximum="1">
${I}${I}<qti-default-value><qti-value>0</qti-value></qti-default-value>
${I}</qti-outcome-declaration>
${matXML(it.mat, I)}${I}<qti-item-body>
${it.blocks.map((b) => blockXML(b, I + I)).join('\n')}
${I}</qti-item-body>
${cats.length ? `${I}<qti-catalog-info>\n${cats.map((c) => `${I}${I}<qti-catalog id="${c.id}">\n${c.cards.map((k) => cardXML(k, I + I + I)).join('\n')}\n${I}${I}</qti-catalog>`).join('\n')}\n${I}</qti-catalog-info>\n` : ''}${I}<qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml"/>
</qti-assessment-item>`;
}

// ---------- Simulate PNP ----------
// profile: { sign, spoken: ''|'computer-read-aloud'|'screen-reader', glossary, translate: lang, simplified, calculator, longdesc, kw, extra }
const PROFILE_SUPPORT = { sign: 'sign-language', glossary: 'glossary-on-screen', simplified: 'simplified-language-portions', longdesc: 'long-description', extra: 'additional-directions', audio: 'audio-description', transcript: 'transcript', hc: 'high-contrast' };
function pnpChanges(it, pf) {
  const ch = [];
  const where = (catId) => { for (const b of it.blocks) { if (b.cat === catId) return BLOCKNAME(b, it); for (const s of allSegs(b)) if (s.cat === catId) return `“${s.t}”`; } return 'the question'; };
  it.catalogs.forEach((c) => c.cards.forEach((k) => {
    const on = Object.entries(PROFILE_SUPPORT).some(([p, sup]) => pf[p] && sup === k.support) || (k.support === 'keyword-translation' && pf.translate) || (k.support === 'spoken' && pf.spoken);
    if (!on) return;
    if (k.support === 'keyword-translation') { const e = (k.entries || []).find((x) => x.lang === pf.translate) || (k.entries || []).find((x) => x.def); ch.push(e ? `${where(c.id)}: translation in ${langName(e.lang)} shown (“${e.html}”)${e.lang !== pf.translate ? ' — the default, there is no ' + langName(pf.translate) + ' version' : ''}` : `${where(c.id)}: no translation for ${langName(pf.translate)}`); return; }
    ch.push(`${where(c.id)}: ${SUP(k.support)[1].toLowerCase()} shown${(k.files || []).length ? ` (${k.files.join(', ')})` : k.html ? ` (“${k.html.slice(0, 60)}”)` : ''}`);
  }));
  if (pf.kw) it.blocks.forEach((b) => allSegs(b).forEach((s) => { if (s.kw) ch.push(`“${s.t}” is emphasised`); }));
  if (pf.calculator) ch.push(it.mat.calc ? `A ${it.mat.calc} calculator is available` : 'The student asks for a calculator, but this question offers none');
  if (pf.spoken) { const sp = speech(it, pf.spoken, pf); ch.push(`Read aloud (${pf.spoken === 'screen-reader' ? 'screen reader' : 'read-aloud tool'}): ${sp.filter((u) => !u.skipped).length} parts read, ${sp.filter((u) => u.skipped).length} skipped`); sp.filter((u) => u.skipped).forEach((u) => ch.push(`  ${u.why}`)); const seen = new Set(); it.blocks.forEach((b) => allSegs(b).forEach((s) => { if (seen.has(s.t + JSON.stringify(s.ssml || '') + s.tts)) return; seen.add(s.t + JSON.stringify(s.ssml || '') + s.tts); if (s.ssml && s.ssml.sub) ch.push(`  “${s.t}” is read as “${s.ssml.sub.alias}”`); if (s.tts && suppressed(s.tts, pf.spoken)) ch.push(`  ${s.math ? 'the formula' : `“${s.t}”`} is skipped`); })); }
  return ch;
}
