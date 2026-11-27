// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = escX;
const ico = (id) => `<svg class="i" aria-hidden="true"><use href="#${id}"/></svg>`;
let liveT;
function say(msg) { const l = $('#live'); l.textContent = ''; clearTimeout(liveT); liveT = setTimeout(() => { l.textContent = msg; }, 30); $('#sb-msg').textContent = msg; }
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const TTS_SAY = { '': 'Read aloud', 'computer-read-aloud': 'Not by read-aloud tools (screen readers still read it)', 'screen-reader': 'Not by screen readers (read-aloud tools still read it)', all: 'Never read aloud' };

let S, UNDO = [];
function init() { S = { item: initItem(), view: 'page', sel: { kind: 'item' }, markup: true, reading: false, rmode: 'computer-read-aloud', pf: { sign: false, spoken: '', glossary: false, translate: '', simplified: false, kw: false, calculator: false, longdesc: false, extra: false, audio: false, hc: false }, open: {}, listened: false, done: {} }; UNDO = []; }
function snap() { UNDO.push(JSON.stringify(S.item)); if (UNDO.length > 100) UNDO.shift(); }
function undo() { const u = UNDO.pop(); if (!u) { say('Nothing to undo.'); return; } S.item = JSON.parse(u); render(); say('Undone.'); }
function changed(msg) { render(); if (msg) say(msg); }
const IT = () => S.item;
const blk = (id) => S.item.blocks.find((b) => b.id === id);
// segment arrays: "p1" = the block's text, "q1:c0" = answer A
function arr(key) { const [id, c] = key.split(':'); const b = blk(id); return c ? b.choices[+c.slice(1)] : b.segs; }
function setArr(key, a) { const [id, c] = key.split(':'); const b = blk(id); if (c) b.choices[+c.slice(1)] = a; else b.segs = a; }
const segAt = (key, si) => arr(key)[si];
// split a segment so [a, z) is its own segment with the patch; returns the new index
function mark(key, si, a, z, patch) {
  const list = arr(key).slice(); const s = list[si];
  if (s.math) { Object.assign(s, patch); setArr(key, list); return si; }
  const parts = []; const base = { ...s }; delete base.t;
  if (a > 0) parts.push({ ...base, t: s.t.slice(0, a) });
  const mid = { ...base, ...patch, t: s.t.slice(a, z) }; parts.push(mid);
  if (z < s.t.length) parts.push({ ...base, t: s.t.slice(z) });
  list.splice(si, 1, ...parts); setArr(key, list); return si + (a > 0 ? 1 : 0);
}
const allKeys = () => S.item.blocks.flatMap((b) => (b.segs ? [b.id] : []).concat((b.choices || []).map((_, i) => `${b.id}:c${i}`)));
// every other place where the same text appears, not yet marked with `field`
function markAll(word, field, patch) {
  let n = 0; const re = new RegExp(`(^|[^A-Za-z])(${word.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')})(?![A-Za-z])`, 'i');
  for (let guard = 0; guard < 50; guard++) {
    let hit = null;
    for (const key of allKeys()) { const list = arr(key); for (let si = 0; si < list.length; si++) { const s = list[si]; if (s.math || s[field]) continue; const m = re.exec(s.t); if (m) { hit = { key, si, a: m.index + m[1].length, z: m.index + m[1].length + m[2].length }; break; } } if (hit) break; }
    if (!hit) break; mark(hit.key, hit.si, hit.a, hit.z, typeof patch === 'function' ? patch() : patch); n++;
  }
  return n;
}
function countOthers(word, field) { const re = new RegExp(`(^|[^A-Za-z])${word.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?![A-Za-z])`, 'gi'); let n = 0; allKeys().forEach((k) => arr(k).forEach((s) => { if (!s.math && !s[field]) n += (s.t.match(re) || []).length; })); return n; }

// ---------- the page ----------
function segHTML(s, key, si) {
  if (s.math) return `<span class="mathbox${s.tts ? ' m-skip' : ''}" contenteditable="false" tabindex="0" role="img" data-math="${key}" data-si="${si}" aria-label="Formula, v equals s divided by t${s.tts ? ', not read aloud' : ''}">v = <span class="frac" aria-hidden="true"><span>s</span><span>t</span></span></span>`;
  const c = [s.cat ? 'm-cat' : '', s.ssml ? 'm-ssml' : '', s.tts ? 'm-skip' : '', s.kw ? 'm-kw' : '', s.lang ? 'm-lang' : ''].filter(Boolean).join(' ');
  return `<span data-si="${si}"${c ? ` class="${c}"` : ''}${s.lang ? ` lang="${s.lang}"` : ''}>${esc(s.t)}</span>`;
}
const edHTML = (key, list, tag = 'p') => `<${tag} class="ed" contenteditable="true" spellcheck="false" data-key="${key}" aria-label="${esc(key.includes(':') ? `Answer ${'ABC'[+key.split(':c')[1]]}` : BLOCKNAME(blk(key), S.item))}">${list.map((s, i) => segHTML(s, key, i)).join('')}</${tag}>`;
function bikeSVG(cls = '') { return `<svg class="bike ${cls}" viewBox="0 0 180 110" aria-hidden="true"><circle cx="45" cy="75" r="26"/><circle cx="135" cy="75" r="26"/><path d="M45 75l30-40h40l20 40M75 35l25 40 15-40M70 30h18M110 28h14"/></svg>`; }
function blockHTML(b) {
  const cur = S.sel.key && S.sel.key.split(':')[0] === b.id;
  if (b.k === 'p') return `<div class="blk${cur ? ' cur' : ''}${b.tts ? ' b-skip' : ''}" data-b="${b.id}">${b.cat ? `<span class="altflag" aria-hidden="true">${ico('i-alt')}</span>` : ''}${edHTML(b.id, b.segs)}</div>`;
  if (b.k === 'img') return `<div class="blk${S.sel.kind === 'img' ? ' cur' : ''}" data-b="${b.id}"><figure class="imgbox${b.state === 'needs' ? ' needs' : ''}" tabindex="0" data-img="${b.id}" role="img" aria-label="Picture ${esc(b.src)}: ${b.state === 'decorative' ? 'decorative' : b.state === 'needs' ? 'no description yet' : esc(b.alt)}">${bikeSVG()}<figcaption>${b.state === 'decorative' ? 'Decorative' : b.state === 'needs' ? `${ico('i-error')} No description yet` : esc(b.alt)}</figcaption></figure></div>`;
  return `<div class="blk${cur ? ' cur' : ''}" data-b="${b.id}"><div class="pobj"><span class="otab">Question 1 · multiple choice</span>${edHTML(b.id, b.segs, 'div')}<ol class="choices">${b.choices.map((c, i) => `<li><span class="ctl" aria-hidden="true"></span>${edHTML(`${b.id}:c${i}`, c, 'span')}${i === 0 ? '<span class="ok-t" style="font-size:var(--qe-fs-s)">Correct</span>' : ''}</li>`).join('')}</ol></div></div>`;
}
// balloons in the margin: what this block has for accessibility
function balloons(b) {
  const it = S.item; const out = [];
  const cardBtn = (catId, k, label) => `<button type="button" class="bal" data-card="${catId}|${k.support}"><b>${esc(SUP(k.support)[1])}</b>${label ? ` · ${esc(label)}` : ''}${(k.files || []).length ? `<small>${esc(k.files.join(', '))}</small>` : k.html ? `<small>${esc(k.html.slice(0, 70))}</small>` : (k.entries || []).length ? `<small>${esc(k.entries.map((e) => `${langName(e.lang)}: ${e.html}`).join(' · '))}</small>` : ''}</button>`;
  if (b.cat && catById(it, b.cat)) catById(it, b.cat).cards.forEach((k) => out.push(cardBtn(b.cat, k, '')));
  const seen = new Set();
  allSegsKeyed(b).forEach(({ s, key, si }) => {
    if (s.cat && catById(it, s.cat) && !seen.has(s.cat)) { seen.add(s.cat); const first = firstUse(s.cat) === b.id; const cards = catById(it, s.cat).cards; if (first) cards.forEach((k) => out.push(cardBtn(s.cat, k, `“${s.t}”`))); else out.push(`<button type="button" class="bal" data-card="${s.cat}|${cards[0].support}"><span><b>“${esc(s.t)}”</b> · ${esc(cards.map((k) => SUP(k.support)[1].toLowerCase()).join(', '))} (as above)</span></button>`); }
    if (s.ssml) { const x = s.ssml; const sig = JSON.stringify([s.t, x]); if (b.k === 'choice' && key.includes(':') && seen.has(sig)) return; seen.add(sig); const how = x.sub ? `read as “${x.sub.alias}”` : x['say-as'] ? `read as ${x['say-as']['interpret-as']}` : x.phoneme ? `sounds like /${x.phoneme.ph}/` : x.prosody ? `${x.prosody.rate} speed` : 'pause before'; const k2 = `ssml${s.t}${how}`; if (!seen.has(k2)) { seen.add(k2); out.push(`<button type="button" class="bal pron" data-pron="${key}|${si}">${ico('i-speak')} <b>“${esc(s.t)}”</b> ${esc(how)}</button>`); } }
    if (s.tts) out.push(`<button type="button" class="bal skip" data-skipnote="${key}|${si}">${ico('i-mute')} <b>${s.math ? 'Formula' : `“${esc(s.t)}”`}</b> ${esc(TTS_SAY[s.tts].toLowerCase())}</button>`);
  });
  if (b.tts) out.push(`<div class="bal skip">${ico('i-mute')} <b>Whole ${esc(BLOCKNAME(b, it))}</b> ${esc(TTS_SAY[b.tts].toLowerCase())}</div>`);
  if (b.k === 'img' && b.state === 'decorative') out.push(`<div class="bal">${ico('i-mute')} <b>Decorative</b> skipped by screen readers</div>`);
  const cur = (S.sel.key && S.sel.key.split(':')[0] === b.id) || (S.sel.kind === 'img' && S.sel.key === b.id);
  if (cur && b.k !== 'img') out.push(`<button type="button" class="qe-btn addalt" data-addalt="${b.id}">${ico('i-plus')} Alternative for ${esc(BLOCKNAME(b, it))}…</button>`);
  return out.join('');
}
function firstUse(cat) { const b = S.item.blocks.find((x) => x.cat === cat || allSegsKeyed(x).some((y) => y.s.cat === cat)); return b && b.id; }
function allSegsKeyed(b) { const o = []; (b.segs || []).forEach((s, si) => o.push({ s, key: b.id, si })); (b.choices || []).forEach((c, ci) => c.forEach((s, si) => o.push({ s, key: `${b.id}:c${ci}`, si }))); return o; }
function pageHTML() {
  const it = S.item; const m = it.mat;
  const mats = [m.calc && `${m.calc} calculator`, m.rule && 'ruler', m.prot && 'protractor', ...m.digital.map((d) => d.label), ...m.physical].filter(Boolean);
  return `<div class="sheet${S.markup ? '' : ' nomarkup'}">
    <div class="brow"><div class="paper-c head"><h2>${esc(it.title)}</h2>${mats.length ? `<p class="matline">${ico('i-tools')} Students may use: ${esc(mats.join(', '))}</p>` : ''}</div><div class="margin-c">${S.markup ? '<span class="mhead">Alternatives and reading</span>' : ''}</div></div>
    ${it.blocks.map((b) => `<div class="brow"><div class="paper-c">${blockHTML(b)}</div>${(() => { const h = S.markup ? balloons(b) : ''; return `<div class="margin-c"${h ? ` role="group" aria-label="Notes for ${esc(BLOCKNAME(b, it))}"` : ''}>${h}</div>`; })()}</div>`).join('')}
    <div class="brow"><div class="paper-c foot"></div><div class="margin-c"></div></div></div>`;
}

// ---------- properties: the Accessibility tab ----------
function readAloudField(cur, id) { return `<fieldset class="pset"><legend>Reading aloud</legend>${Object.entries(TTS_SAY).map(([v, t]) => `<label><input type="radio" name="${id}" value="${v}" ${cur === v || (!cur && v === '') ? 'checked' : ''}> <span>${esc(t)}</span></label>`).join('')}<span class="qn">data-qti-suppress-tts</span></fieldset>`; }
function langField(cur, id, label = 'Language') { return `<div class="pfield"><label for="${id}">${label}</label><select class="qe-input" id="${id}">${LANGS.map(([v, t]) => `<option value="${v}" ${v === (cur || '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><span class="qn">${id === 'it-lang' ? 'xml:lang' : 'lang'}</span></div>`; }
function ariaHTML(b) {
  const a = b.aria || {}; const others = S.item.blocks.filter((x) => x.id !== b.id);
  return `<details class="adv" ${S.open.aria ? 'open' : ''} id="d-aria"><summary>For screen readers (ARIA)</summary>
    <div class="pfield"><label for="a-label">Label</label><input class="qe-input" id="a-label" value="${esc(a.label || '')}" placeholder="read instead of the text"><span class="qn">aria-label</span></div>
    <div class="pfield"><label for="a-desc">Described by</label><select class="qe-input" id="a-desc"><option value="">Nothing</option>${others.map((x) => `<option value="${x.id}" ${a.describedby === x.id ? 'selected' : ''}>${esc(BLOCKNAME(x, S.item))}</option>`).join('')}</select><span class="qn">aria-describedby</span></div>
    <div class="pfield"><label for="a-live">Announce changes</label><select class="qe-input" id="a-live"><option value="">No</option><option value="polite" ${a.live === 'polite' ? 'selected' : ''}>When the student is idle</option><option value="assertive" ${a.live === 'assertive' ? 'selected' : ''}>At once</option></select><span class="qn">aria-live</span></div>
    <div class="pfield"><span></span><label><input type="checkbox" class="qe-checkbox" id="a-hidden" ${a.hidden ? 'checked' : ''}> Hide from screen readers</label><span class="qn">aria-hidden</span></div>
    <div class="pfield"><label for="a-crole">This text is</label><select class="qe-input" id="a-crole"><option value="">Normal content</option><option value="screen-reader-orientation" ${b.crole === 'screen-reader-orientation' ? 'selected' : ''}>Orientation for screen-reader users</option><option value="long-description" ${b.crole === 'long-description' ? 'selected' : ''}>A long description</option></select><span class="qn">data-qti-a11y-content-role</span></div>
    <details class="adv"><summary>All ARIA attributes</summary><div class="pfield"><label for="a-role">Role</label><input class="qe-input" id="a-role" value="${esc(a.role || '')}" placeholder="none" list="roles"><datalist id="roles"><option value="note"><option value="region"><option value="presentation"><option value="math"><option value="group"></datalist><span class="qn">role</span></div><p class="help">Every other aria-* attribute is in the general attribute list (ADR 0008); attributes QTI does not know go in as data-qti-aria-… .</p></details></details>`;
}
function propsHTML() {
  const it = S.item; const s = S.sel;
  if (S.view === 'pnp') return `<p class="help">Choose what this student needs on the left. Catalogue content stays hidden until a student’s profile asks for it (info§5.29); this view shows it.</p>`;
  if (s.kind === 'img') { const b = blk(s.key); return `<h3>Alt text</h3><p class="help">How would you describe this picture to someone who cannot see it?</p>
    <label class="qe-field"><span class="sr">Description</span><textarea class="qe-input" id="i-alt" rows="3" ${b.state === 'decorative' ? 'disabled' : ''} placeholder="e.g. A girl on a bicycle">${esc(b.state === 'described' ? b.alt : '')}</textarea></label><span class="qn">alt</span>
    <label class="chk"><input type="checkbox" class="qe-checkbox" id="i-deco" ${b.state === 'decorative' ? 'checked' : ''}> Mark as decorative</label><p class="help">Decorative pictures add nothing to the question; screen readers skip them (alt="").</p>
    <button class="qe-btn" type="button" id="i-long">Long description…</button><span class="qn">qti-card support="long-description"</span>
    ${ariaHTML(b)}`; }
  if (s.kind === 'math') { const seg = segAt(s.key, s.si); return `<h3>Formula</h3>
    <div class="pfield"><label for="m-say">Read as</label><input class="qe-input" id="m-say" value="${esc(seg.alabel || '')}" placeholder="v equals s divided by t"><span class="help">What voices say for this formula.</span><span class="qn">aria-label on a span around the math</span></div>
    ${readAloudField(seg.tts || '', 'm-tts')}<button class="qe-btn" type="button" id="m-listen">${ico('i-speak')} Listen</button>`; }
  if (s.kind === 'seg') { const seg = segAt(s.key, s.si); const c = seg.cat && catById(it, seg.cat);
    return `<h3>“${esc(seg.t)}”</h3>${langField(seg.lang, 's-lang', 'Language of these words')}
    ${readAloudField(seg.tts || '', 's-tts')}
    <div class="pfield"><span>Pronunciation</span><span>${seg.ssml ? esc(JSON.stringify(seg.ssml)) : 'As written'}</span><span class="qn">data-ssml</span></div><button class="qe-btn" type="button" id="s-pron">${ico('i-speak')} Pronunciation…</button>
    <div class="pfield"><span>Alternatives</span><span>${c ? esc(c.cards.map((k) => SUP(k.support)[1]).join(', ')) : 'None'}</span><span class="qn">data-catalog-idref</span></div>
    <div class="row"><button class="qe-btn" type="button" id="s-gloss">Glossary…</button><button class="qe-btn" type="button" id="s-trans">Translate…</button></div>
    <label class="chk"><input type="checkbox" class="qe-checkbox" id="s-kw" ${seg.kw ? 'checked' : ''}> Emphasise for students who need key words emphasised</label><span class="qn">class="qti-keyword-emphasis"</span>`; }
  if (s.kind === 'block') { const b = blk(s.key.split(':')[0]); const c = b.cat && catById(it, b.cat);
    return `<h3>${esc(BLOCKNAME(b, it)[0].toUpperCase() + BLOCKNAME(b, it).slice(1))}</h3>
    <div class="pfield"><span>Alternatives</span><span>${c ? esc(c.cards.map((k) => SUP(k.support)[1]).join(', ')) : 'None'}</span><span class="qn">data-catalog-idref → qti-catalog</span></div>
    <button class="qe-btn" type="button" id="b-alt">${ico('i-alt')} Alternatives…</button>
    ${langField(b.lang, 'b-lang')}${readAloudField(b.tts || '', 'b-tts')}${ariaHTML(b)}
    <p class="help">Select words for glossary, translation or pronunciation (Shift+F10).</p>`; }
  const m = it.mat;
  return `<h3>The question</h3>${langField(it.lang, 'it-lang', 'Language of the question')}
    <div class="pfield"><span>Materials</span><span>${esc([m.calc && `${m.calc} calculator`, m.rule && 'ruler', m.prot && 'protractor', ...m.digital.map((d) => d.label), ...m.physical].filter(Boolean).join(', ') || 'None')}</span><span class="qn">qti-companion-materials-info</span></div>
    <button class="qe-btn" type="button" id="it-mat">${ico('i-tools')} Materials…</button>
    <p class="help">Click a paragraph, a picture or a formula to see its accessibility.</p>`;
}

// ---------- context menu ----------
let menuBack = null;
function openMenu(items, x, y) {
  menuBack = document.activeElement;
  $('#menuhost').innerHTML = `<div class="qe-menu ctxmenu" role="menu" aria-label="Accessibility" style="left:${x}px;top:${y}px">${items.map((it, i) => it === '-' ? '<div role="separator" class="qe-menu-sep"></div>' : `<button type="button" role="menuitem" class="qe-menuitem" data-mi="${i}" tabindex="-1"${it.dis ? ' aria-disabled="true"' : ''}><span class="qe-menuitem-label">${esc(it.label)}</span>${it.key ? `<span class="qe-menuitem-shortcut">${esc(it.key)}</span>` : ''}</button>`).join('')}</div>`;
  const mi = $$('#menuhost [role="menuitem"]'); mi[0] && mi[0].focus();
  mi.forEach((b) => { b.onclick = () => { const it = items[+b.dataset.mi]; if (it.dis) return; closeMenu(false); it.run(); }; b.onkeydown = (e) => { const k = mi.indexOf(b); if (e.key === 'ArrowDown') { e.preventDefault(); mi[(k + 1) % mi.length].focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); mi[(k - 1 + mi.length) % mi.length].focus(); } else if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); } else if (e.key === 'Tab') { e.preventDefault(); closeMenu(true); } }; });
}
function closeMenu(back) { $('#menuhost').innerHTML = ''; if (back && menuBack) menuBack.focus(); }
// the text the menu acts on: the selection, or the word at the caret
function selTarget() {
  const sel = getSelection(); if (!sel.rangeCount) return null;
  const an = sel.anchorNode, fn = sel.focusNode; const el = (n) => (n && (n.nodeType === 3 ? n.parentElement : n));
  const sa = el(an) && el(an).closest('[data-si]'), sf = el(fn) && el(fn).closest('[data-si]'); const ed = el(an) && el(an).closest('.ed');
  if (!ed) return null; const key = ed.dataset.key;
  if (!sa || !sf) return { key, block: true };
  if (sa !== sf) return { key, err: 'Select words within one piece of text.' };
  const si = +sa.dataset.si; const s = segAt(key, si); if (s.math) return { key, si, math: true };
  let a = Math.min(sel.anchorOffset, sel.focusOffset), z = Math.max(sel.anchorOffset, sel.focusOffset);
  if (a === z) { const t = s.t; while (a > 0 && /[\w/’']/.test(t[a - 1])) a--; while (z < t.length && /[\w/’']/.test(t[z])) z++; }
  while (a < z && /[\s.,:;?!]/.test(s.t[a])) a++; while (z > a && /[\s.,:;?!]/.test(s.t[z - 1])) z--;
  if (a === z) return { key, block: true };
  return { key, si, a, z, text: s.t.slice(a, z), whole: a === 0 && z === s.t.length };
}
// make the selected text its own segment (or use the segment when it is already exactly that)
function claim(t, patch = {}) { if (t.whole) { Object.assign(segAt(t.key, t.si), patch); return t.si; } return mark(t.key, t.si, t.a, t.z, patch); }
function contextMenu(x, y) {
  const t = selTarget(); const a = document.activeElement;
  if (a && a.dataset && a.dataset.img) { const id = a.dataset.img; openMenu([{ label: 'Edit alt text', run: () => { S.sel = { kind: 'img', key: id }; render(); $('#i-alt') && !$('#i-alt').disabled ? $('#i-alt').focus() : $('#i-deco').focus(); } }, { label: blk(id).state === 'decorative' ? 'Not decorative' : 'Mark as decorative', run: () => setDecorative(id, blk(id).state !== 'decorative') }, { label: 'Long description…', run: () => altDialog(id, 'long-description') }], x, y); return; }
  if (a && a.dataset && a.dataset.math) { const key = a.dataset.math, si = +a.dataset.si; openMenu([{ label: 'Say how it sounds…', run: () => { S.sel = { kind: 'math', key, si }; render(); $('#m-say').focus(); } }, { label: segAt(key, si).tts ? 'Read it aloud again' : 'Don’t read aloud', run: () => setMathTts(key, si, segAt(key, si).tts ? '' : 'computer-read-aloud') }], x, y); return; }
  if (!t) { say('Put the cursor in the text first.'); return; }
  if (t.err) { say(t.err); return; }
  const bid = t.key.split(':')[0];
  if (t.math) { a && a.blur(); const m = $(`[data-math="${t.key}"][data-si="${t.si}"]`); m && m.focus(); contextMenu(x, y); return; }
  const items = t.block ? [] : [
    { label: `Add “${t.text}” to the glossary…`, key: 'Ctrl+Alt+G', run: () => glossaryDialog(t) },
    { label: `Translate “${t.text}”…`, run: () => translateDialog(t) },
    { label: `How “${t.text}” sounds…`, run: () => pronDialog(t) },
    { label: `Don’t read “${t.text}” aloud`, run: () => { snap(); const si = claim(t, { tts: 'computer-read-aloud' }); S.sel = { kind: 'seg', key: t.key, si }; changed(`“${t.text}” is not read by read-aloud tools; screen readers still read it. Change it in Properties.`); } },
    { label: `Emphasise “${t.text}” for key-word emphasis`, run: () => { snap(); const si = claim(t, { kw: true }); S.sel = { kind: 'seg', key: t.key, si }; changed(`“${t.text}” is emphasised for students whose profile asks for it.`); } },
    { label: `Language of “${t.text}”…`, run: () => { snap(); const si = claim(t); S.sel = { kind: 'seg', key: t.key, si }; render(); $('#s-lang').focus(); } },
    '-'];
  items.push({ label: `Alternatives for ${BLOCKNAME(blk(bid), S.item)}…`, key: 'Ctrl+Alt+M', run: () => altDialog(bid) });
  openMenu(items, x, y);
}

// ---------- dialogs ----------
let dlgBack = null;
function openDialog(html, back) { dlgBack = back || document.activeElement; const sc = $('#scrim'); sc.innerHTML = html; sc.hidden = false; const d = $('[role="dialog"]', sc); d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDialog(); } if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && e.target.type !== 'radio') { e.preventDefault(); const ok = $('#dlg-ok'); ok && ok.click(); } if (e.key === 'Tab') { const f = $$('button, input, select, textarea', d).filter((x) => !x.disabled && x.offsetParent); const k = f.indexOf(document.activeElement); if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && k === f.length - 1) { e.preventDefault(); f[0].focus(); } } }); return d; }
function closeDialog(target) { const sc = $('#scrim'); sc.hidden = true; sc.innerHTML = ''; const t = target || dlgBack; if (t && t !== document.body && document.body.contains(t)) t.focus(); else { const ed = $('.blk.cur .ed') || $('#desk'); ed && ed.focus(); } }
const btns = (extra = '') => `<div class="qe-dialog-buttons">${extra}<span class="grow"></span><button class="qe-btn qe-btn-default" type="button" id="dlg-ok">OK</button><button class="qe-btn" type="button" id="dlg-cancel">Cancel</button></div>`;
const dlg = (title, body, w = 520, extra = '') => `<div class="qe-dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" style="width:${w}px"><div class="qe-dialog-title" id="dlg-t">${title}</div><div class="qe-dialog-body">${body}</div>${btns(extra)}</div>`;
function ensureCat(id) { let c = catById(S.item, id); if (!c) { c = { id, cards: [] }; S.item.catalogs.push(c); } return c; }
function setCard(c, card) { const i = c.cards.findIndex((k) => k.support === card.support); if (i >= 0) c.cards[i] = card; else c.cards.push(card); }

function altDialog(bid, preset, existing) {
  const b = blk(bid); const it = S.item; const c = b.cat && catById(it, b.cat);
  const have = new Set(c ? c.cards.map((k) => k.support) : []);
  const card = existing || null; const sup0 = card ? card.support : preset || SUPPORTS.find((s) => !have.has(s[0]))[0];
  const groups = [...new Set(SUPPORTS.map((s) => s[3]))];
  const opts = groups.map((g) => `<optgroup label="${g}">${SUPPORTS.filter((s) => s[3] === g).map((s) => `<option value="${s[0]}" ${s[0] === sup0 ? 'selected' : ''} ${have.has(s[0]) && s[0] !== sup0 ? 'disabled' : ''}>${esc(s[1])}${have.has(s[0]) && s[0] !== sup0 ? ' (already added)' : ''}</option>`).join('')}</optgroup>`).join('') + '<optgroup label="Own"><option value="ext:">Own support…</option></optgroup>';
  const body = () => { const sup = $('#a-sup') ? $('#a-sup').value : sup0; const kind = SUP(sup)[2]; const hint = SUP(sup)[4]; const files = PACKAGE.filter((p) => !hint || p[1].startsWith(hint));
    return kind === 'file' ? `<div class="pfield"><label for="a-file">File</label><select class="qe-input" id="a-file">${files.map((f) => `<option value="${f[0]}" ${card && (card.files || [])[0] === f[0] ? 'selected' : ''}>${esc(f[0])}</option>`).join('')}<option value="">Add a file to the package…</option></select><span class="help">From this package. The type is filled in: ${esc(files[0] ? files[0][1] : '')}.</span><span class="qn">qti-file-href mime-type</span></div>`
      : `<label class="qe-field"><span>Text</span><textarea class="qe-input" id="a-text" rows="4">${esc(card ? card.html : '')}</textarea></label><span class="qn">qti-html-content</span>`; };
  openDialog(dlg(`Alternative for ${esc(BLOCKNAME(b, it))}`, `<p class="help" style="margin:0">Shown only to students whose profile asks for it, next to or instead of “${esc(blockText(b).slice(0, 50))}…”.</p>
    <div class="pfield"><label for="a-sup">Kind</label><select class="qe-input" id="a-sup" ${card ? 'disabled' : ''}>${opts}</select><span class="qn">qti-card support</span></div>
    <div id="a-ext" hidden class="pfield"><label for="a-extn">Name</label><input class="qe-input" id="a-extn" placeholder="e.g. picture-symbols"><span class="qn">ext:…</span></div>
    <div id="a-body">${body()}</div>
    ${langField(card ? card.lang : '', 'a-lang', 'Language of this alternative')}
    <p class="err" id="a-err" role="alert"></p>`, 540, card ? '<button class="qe-btn" type="button" id="a-del">Remove this alternative</button>' : ''));
  $('#a-sup').onchange = () => { $('#a-ext').hidden = $('#a-sup').value !== 'ext:'; $('#a-body').innerHTML = body(); };
  $('#dlg-cancel').onclick = () => closeDialog();
  const del = $('#a-del'); if (del) del.onclick = () => { snap(); const cc = catById(it, b.cat); cc.cards = cc.cards.filter((k) => k.support !== card.support); if (!cc.cards.length) { it.catalogs = it.catalogs.filter((x) => x !== cc); delete b.cat; } closeDialog(); changed(`${SUP(card.support)[1]} removed from ${BLOCKNAME(b, it)}.`); };
  $('#dlg-ok').onclick = () => {
    let sup = $('#a-sup').value; if (sup === 'ext:') { const n = slug($('#a-extn').value); if (!n) { $('#a-err').textContent = 'Give your own support a name.'; return; } sup = 'ext:' + n; }
    const nc = { support: sup, lang: $('#a-lang').value };
    if (SUP(sup)[2] === 'file') { const f = $('#a-file').value; if (!f) { $('#a-err').textContent = 'Adding files is part of step 10; choose a file from the package.'; return; } nc.files = [f]; } else { const t = $('#a-text').value.trim(); if (!t) { $('#a-err').textContent = 'Type the text of the alternative.'; $('#a-text').focus(); return; } nc.html = t; }
    snap(); const id = b.cat || `alt-${b.id}`; const cc = ensureCat(id); setCard(cc, nc); b.cat = id;
    S.sel = { kind: 'block', key: b.id }; closeDialog(); changed(`${SUP(sup)[1]} added to ${BLOCKNAME(b, it)}${nc.files ? ` (${nc.files[0]})` : ''}. It is shown only to students whose profile asks for it; try it in Simulate PNP.`);
    const bal = $(`[data-card="${id}|${sup}"]`); bal ? bal.focus() : null;
  };
  (card ? ($('#a-text') || $('#a-file')) : $('#a-sup')).focus();
}
function glossaryDialog(t) {
  const others = countOthers(t.text, 'cat') - 1;
  openDialog(dlg(`Add “${esc(t.text)}” to the glossary`, `<label class="qe-field"><span>Definition</span><textarea class="qe-input" id="g-def" rows="3"></textarea></label><span class="qn">qti-card support="glossary-on-screen"</span>
    ${others > 0 ? `<label class="chk"><input type="checkbox" class="qe-checkbox" id="g-all" checked> Also link the other ${plural(others, 'place')} where “${esc(t.text)}” appears</label>` : ''}<p class="err" id="g-err" role="alert"></p>`));
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    const def = $('#g-def').value.trim(); if (!def) { $('#g-err').textContent = 'Type the definition.'; $('#g-def').focus(); return; }
    snap(); const cur = segAt(t.key, t.si); const id = cur.cat || `glossary-${slug(t.text)}`; const c = ensureCat(id); setCard(c, { support: 'glossary-on-screen', html: def });
    const si = claim(t, { cat: id }); let n = 0; if ($('#g-all') && $('#g-all').checked) n = markAll(t.text, 'cat', { cat: id });
    S.sel = { kind: 'seg', key: t.key, si }; closeDialog(); changed(`“${t.text}” is in the glossary${n ? `, in ${plural(n + 1, 'place')}` : ''}. Students with “glossary” in their profile can open the definition.`);
  };
  $('#g-def').focus();
}
function translateDialog(t) {
  const cur = segAt(t.key, t.si); const c0 = cur.cat && catById(S.item, cur.cat); const card = c0 && c0.cards.find((k) => k.support === 'keyword-translation');
  const rows = (card ? card.entries : [{ lang: 'es', html: '', def: true }, { lang: 'ar', html: '', def: false }]);
  const rowHTML = (e, i) => `<div class="trow"><select class="qe-input" data-tl="${i}" aria-label="Language ${i + 1}">${LANGS.filter((l) => l[0]).map(([v, n]) => `<option value="${v}" ${v === e.lang ? 'selected' : ''}>${n}</option>`).join('')}</select><input class="qe-input" data-tt="${i}" aria-label="Translation ${i + 1}" value="${esc(e.html)}"><label><input type="radio" name="tdef" value="${i}" ${e.def ? 'checked' : ''}> Default</label></div>`;
  openDialog(dlg(`Translate “${esc(t.text)}”`, `<p class="help" style="margin:0">Students with this language in their profile see the translation (keyword translation). The default is used when their language is not here.</p><div id="trows">${rows.map(rowHTML).join('')}</div><button class="qe-btn" type="button" id="t-add">${ico('i-plus')} Another language</button><span class="qn">qti-card-entry xml:lang default</span><p class="err" id="t-err" role="alert"></p>`, 560));
  $('#t-add').onclick = () => { const n = $$('[data-tl]').length; $('#trows').insertAdjacentHTML('beforeend', rowHTML({ lang: 'pl', html: '', def: false }, n)); $(`[data-tl="${n}"]`).focus(); };
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    const ents = $$('[data-tl]').map((s, i) => ({ lang: s.value, html: $(`[data-tt="${i}"]`).value.trim(), def: $(`input[name="tdef"][value="${i}"]`).checked })).filter((e) => e.html);
    if (!ents.length) { $('#t-err').textContent = 'Type at least one translation.'; $('[data-tt="0"]').focus(); return; }
    if (new Set(ents.map((e) => e.lang)).size < ents.length) { $('#t-err').textContent = 'Each language once.'; return; }
    snap(); const id = cur.cat || `glossary-${slug(t.text)}`; const c = ensureCat(id); setCard(c, { support: 'keyword-translation', entries: ents });
    const si = claim(t, { cat: id }); S.sel = { kind: 'seg', key: t.key, si }; closeDialog(); changed(`“${t.text}” has ${plural(ents.length, 'translation')}: ${ents.map((e) => langName(e.lang)).join(', ')}.`);
  };
  $('[data-tt="0"]').focus();
}
// what a pronunciation setting turns into, and what it will say
function pronFromForm() {
  const how = $('input[name="ph"]:checked').value; const x = {};
  if (how === 'sub') { const v = $('#p-alias').value.trim(); if (v) x.sub = { alias: v }; }
  if (how === 'sayas') x['say-as'] = { 'interpret-as': $('#p-as').value };
  if (how === 'phoneme') { const v = $('#p-ph').value.trim(); if (v) x.phoneme = { ph: v, alphabet: $('#p-alpha').value }; }
  if ($('#p-break').checked) x.break = { strength: 'medium' };
  if ($('#p-rate').value) x.prosody = { rate: $('#p-rate').value };
  return x;
}
function sayFor(text, x) { const notes = []; const t = spokenSeg({ t: text, ssml: x }, 'computer-read-aloud', notes); return { t, notes }; }
let voiceOk = typeof speechSynthesis !== 'undefined';
function speak(list) { // [{text, rate}]
  S.listened = true; renderPath();
  if (!voiceOk || !speechSynthesis.getVoices) return false;
  try { speechSynthesis.cancel(); list.forEach((u) => { const v = new SpeechSynthesisUtterance(u.text); v.rate = u.rate || 1; v.lang = S.item.lang || 'en'; speechSynthesis.speak(v); }); return speechSynthesis.getVoices().length > 0; } catch (e) { return false; }
}
function pronDialog(t) {
  const cur = segAt(t.key, t.si); const x = (t.whole && cur.ssml) || {};
  const how = x.sub ? 'sub' : x['say-as'] ? 'sayas' : x.phoneme ? 'phoneme' : 'sub';
  const others = countOthers(t.text, 'ssml') - (cur.ssml ? 0 : 1);
  openDialog(dlg(`How “${esc(t.text)}” sounds`, `<fieldset class="pset"><legend>Say it…</legend>
      <label><input type="radio" name="ph" value="sub" ${how === 'sub' ? 'checked' : ''}> as these words: <input class="qe-input" id="p-alias" aria-label="Words to say" value="${esc(x.sub ? x.sub.alias : '')}" placeholder="kilometres per hour"></label>
      <label><input type="radio" name="ph" value="sayas" ${how === 'sayas' ? 'checked' : ''}> as <select class="qe-input" id="p-as" aria-label="Read as" style="width:auto">${[['characters', 'separate letters'], ['cardinal', 'a number'], ['ordinal', 'an ordinal (1st, 2nd)'], ['date', 'a date'], ['time', 'a time'], ['telephone', 'a phone number']].map(([v, n]) => `<option value="${v}" ${x['say-as'] && x['say-as']['interpret-as'] === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label><input type="radio" name="ph" value="phoneme" ${how === 'phoneme' ? 'checked' : ''}> sounding like <input class="qe-input" id="p-ph" aria-label="Pronunciation" value="${esc(x.phoneme ? x.phoneme.ph : '')}" placeholder="ˈæv(ə)rɪdʒ" style="width:120px"> <select class="qe-input" id="p-alpha" aria-label="Alphabet" style="width:auto"><option value="ipa">IPA</option><option value="x-sampa" ${x.phoneme && x.phoneme.alphabet === 'x-sampa' ? 'selected' : ''}>X-SAMPA</option></select></label>
      <label><input type="radio" name="ph" value="none"> as written</label></fieldset>
    <label class="chk"><input type="checkbox" class="qe-checkbox" id="p-break" ${x.break ? 'checked' : ''}> Short pause before it</label>
    <div class="pfield"><label for="p-rate">Speed</label><select class="qe-input" id="p-rate"><option value="">Normal</option>${['x-slow', 'slow', 'fast', 'x-fast'].map((r) => `<option value="${r}" ${x.prosody && x.prosody.rate === r ? 'selected' : ''}>${r.replace('x-', 'very ')}</option>`).join('')}</select></div>
    <div class="willsay"><button class="qe-btn" type="button" id="p-listen">${ico('i-speak')} Listen</button><span id="p-say" role="status"></span></div>
    ${others > 0 ? `<label class="chk"><input type="checkbox" class="qe-checkbox" id="p-all" checked> The same for the other ${plural(others, 'place')} where “${esc(t.text)}” appears</label>` : ''}
    <span class="qn">data-ssml (sub, say-as, phoneme, break, prosody)</span><p class="err" id="p-err" role="alert"></p>`, 580));
  const upd = () => { const r = sayFor(t.text, pronFromForm()); $('#p-say').textContent = `Will say: “${r.t.trim()}”${r.notes.length ? ' · ' + r.notes.join('; ') : ''}`; };
  $$('#scrim input, #scrim select').forEach((e) => { e.oninput = upd; e.onchange = upd; }); upd();
  $('#p-alias').onfocus = () => { $('input[name="ph"][value="sub"]').checked = true; upd(); };
  $('#p-ph').onfocus = () => { $('input[name="ph"][value="phoneme"]').checked = true; upd(); };
  $('#p-listen').onclick = () => { const r = sayFor(t.text, pronFromForm()); const x = pronFromForm(); const spoke = speak([{ text: r.t, rate: { 'x-slow': 0.6, slow: 0.8, fast: 1.25, 'x-fast': 1.5 }[x.prosody && x.prosody.rate] || 1 }]); $('#p-say').textContent = `${spoke ? 'Speaking' : 'No voice in this browser; it would say'}: “${r.t.trim()}”`; };
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#dlg-ok').onclick = () => {
    const x = pronFromForm(); const how = $('input[name="ph"]:checked').value;
    if (how === 'sub' && !x.sub) { $('#p-err').textContent = 'Type the words to say.'; $('#p-alias').focus(); return; }
    if (how === 'phoneme' && !x.phoneme) { $('#p-err').textContent = 'Type how it sounds.'; $('#p-ph').focus(); return; }
    snap(); const has = Object.keys(x).length; const si = claim(t, has ? { ssml: x } : {}); if (!has) delete segAt(t.key, si).ssml;
    let n = 0; if (has && $('#p-all') && $('#p-all').checked) n = markAll(t.text, 'ssml', () => JSON.parse(JSON.stringify({ ssml: x })));
    S.sel = { kind: 'seg', key: t.key, si }; closeDialog(); changed(has ? `“${t.text}” will be read as “${sayFor(t.text, x).t.trim()}”${n ? `, in ${plural(n + 1, 'place')}` : ''}.` : `“${t.text}” is read as written.`);
  };
  (how === 'sub' ? $('#p-alias') : $('input[name="ph"]:checked')).focus();
}
function matDialog() {
  const m = S.item.mat;
  openDialog(dlg('Materials students can use', `<p class="help" style="margin:0">For this question only. Players show them as tools; the student’s profile can ask for a calculator on screen.</p>
    <fieldset class="pset"><legend>Calculator</legend><label><input type="checkbox" class="qe-checkbox" id="c-on" ${m.calc ? 'checked' : ''}> A calculator</label>
    <div class="pfield"><label for="c-type">Kind</label><select class="qe-input" id="c-type">${[['basic', 'Basic (+ − × ÷)'], ['standard', 'Standard'], ['scientific', 'Scientific'], ['graphing', 'Graphing']].map(([v, t]) => `<option value="${v}" ${m.calc === v ? 'selected' : ''}>${t}</option>`).join('')}</select><span class="qn">qti-calculator-type</span></div>
    <div class="pfield"><label for="c-desc">Description</label><input class="qe-input" id="c-desc" value="${esc(m.calcDesc || '')}" placeholder="Basic calculator"><span class="qn">qti-description</span></div></fieldset>
    <fieldset class="pset"><legend>Measuring</legend><label><input type="checkbox" class="qe-checkbox" id="r-on" ${m.rule ? 'checked' : ''}> A ruler of <input class="qe-input num" id="r-len" aria-label="Ruler length" value="${m.rule ? m.rule.min : 30}"> cm, marks every <select class="qe-input" id="r-minor" aria-label="Small marks" style="width:auto"><option value="1">1 mm</option><option value="">none</option></select></label>
    <label><input type="checkbox" class="qe-checkbox" id="pr-on" ${m.prot ? 'checked' : ''}> A protractor, marks every 1°</label><span class="qn">qti-rule (qti-rule-system-si) · qti-protractor</span></fieldset>
    <fieldset class="pset"><legend>Other</legend><label class="qe-field"><span>Things on the table (one per line)</span><textarea class="qe-input" id="o-phys" rows="2" placeholder="Scrap paper">${esc(m.physical.join('\n'))}</textarea></label><span class="qn">qti-physical-material</span>
    <p class="help">Files from the package for students (qti-digital-material): Insert › File for students (step 9).</p></fieldset>`, 560));
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#c-type').onchange = () => { $('#c-on').checked = true; };
  $('#dlg-ok').onclick = () => {
    snap(); m.calc = $('#c-on').checked ? $('#c-type').value : ''; m.calcDesc = $('#c-desc').value.trim();
    const len = parseInt($('#r-len').value, 10) || 30; m.rule = $('#r-on').checked ? { sys: 'si', desc: `Ruler, ${len} cm`, min: len, major: 1, majorUnit: 'Centimeter', minor: $('#r-minor').value, minorUnit: 'Millimeter' } : null;
    m.prot = $('#pr-on').checked ? { desc: 'Protractor', major: 10, minor: 1 } : null;
    m.physical = $('#o-phys').value.split('\n').map((x) => x.trim()).filter(Boolean);
    closeDialog($('#matbtn')); changed(`Materials: ${[m.calc && `${m.calc} calculator`, m.rule && 'ruler', m.prot && 'protractor', ...m.physical].filter(Boolean).join(', ') || 'none'}.`);
  };
  $('#c-on').focus();
}

// ---------- read aloud bar ----------
function readHTML() {
  if (!S.reading || S.view !== 'page') return '';
  const list = speech(S.item, S.rmode);
  return `<div class="readbar" role="region" aria-label="Read aloud"><div class="row"><b>${ico('i-speak')} Read aloud</b>
    <label>As <select class="qe-input" id="r-mode" style="width:auto"><option value="computer-read-aloud" ${S.rmode === 'computer-read-aloud' ? 'selected' : ''}>a read-aloud tool</option><option value="screen-reader" ${S.rmode === 'screen-reader' ? 'selected' : ''}>a screen reader</option></select></label>
    <button class="qe-btn qe-btn-default" type="button" id="r-play">Play</button><button class="qe-btn" type="button" id="r-stop">Stop</button><span class="grow"></span><button class="qe-btn" type="button" id="r-close">Close</button></div>
    <ol class="saylist">${list.map((u) => `<li class="${u.skipped ? 'skipped' : ''}">${u.skipped ? `<i>${esc(u.why)}</i>` : `“${esc(u.text)}”${u.rate && u.rate !== 1 ? ` <small>(speed ${u.rate})</small>` : ''}${u.notes && u.notes.length ? ` <small>${esc(u.notes.join('; '))}</small>` : ''}`}</li>`).join('')}</ol></div>`;
}

// ---------- Simulate PNP ----------
const PRESETS = { none: ['Nothing', {}], signtts: ['Sign language + text-to-speech', { sign: true, spoken: 'computer-read-aloud' }], sr: ['Screen reader', { spoken: 'screen-reader', longdesc: true }], lang: ['Second language (Spanish)', { translate: 'es', glossary: true, simplified: true }], dys: ['Dyslexia', { spoken: 'computer-read-aloud', kw: true, glossary: true, calculator: true }] };
function studentSeg(s, pf) {
  if (s.math) return `<span class="mathbox s">v = <span class="frac" aria-hidden="true"><span>s</span><span>t</span></span></span>`;
  let h = esc(s.t); const c = s.cat && catById(S.item, s.cat);
  if (s.kw && pf.kw) h = `<strong class="kwon">${h}</strong>`;
  if (c && pf.glossary && c.cards.some((k) => k.support === 'glossary-on-screen')) h = `<span class="glossw" title="${esc(c.cards.find((k) => k.support === 'glossary-on-screen').html)}">${h}<span class="glossdef">${esc(c.cards.find((k) => k.support === 'glossary-on-screen').html)}</span></span>`;
  if (c && pf.translate) { const k = c.cards.find((x) => x.support === 'keyword-translation'); if (k) { const e = k.entries.find((x) => x.lang === pf.translate) || k.entries.find((x) => x.def); if (e) h += ` <span class="trans" lang="${e.lang}">(${esc(e.html)})</span>`; } }
  return h;
}
function studentHTML(pf) {
  const it = S.item; const m = it.mat;
  const cardOf = (b, sup) => b.cat && catById(it, b.cat) && catById(it, b.cat).cards.find((k) => k.support === sup);
  const blocks = it.blocks.map((b) => {
    let extra = '';
    const sign = pf.sign && cardOf(b, 'sign-language'); if (sign) extra += `<div class="signvid" role="img" aria-label="Sign language video ${esc((sign.files || [])[0] || '')}"><span class="play" aria-hidden="true">▶</span> Sign language video<small>${esc((sign.files || [])[0] || sign.html || '')}</small></div>`;
    const simp = pf.simplified && cardOf(b, 'simplified-language-portions'); const xtra = pf.extra && cardOf(b, 'additional-directions'); const ld = pf.longdesc && cardOf(b, 'long-description'); const ad = pf.audio && cardOf(b, 'audio-description');
    if (xtra) extra += `<p class="altbox"><b>Instructions:</b> ${esc(xtra.html)}</p>`; if (ld) extra += `<p class="altbox"><b>Description:</b> ${esc(ld.html)}</p>`; if (ad) extra += `<p class="altbox"><b>Audio description:</b> ${esc((ad.files || [])[0] || '')}</p>`;
    if (b.k === 'p') return `<div class="sblk">${simp ? `<p class="altbox"><b>Simpler:</b> ${esc(simp.html)}</p>` : `<p>${b.segs.map((s) => studentSeg(s, pf)).join('')}</p>`}${extra}</div>`;
    if (b.k === 'img') return `<div class="sblk"><figure class="imgbox s${pf.hc && cardOf(b, 'high-contrast') ? ' hc' : ''}">${bikeSVG()}</figure>${extra}</div>`;
    return `<div class="sblk"><p><b>${b.segs.map((s) => studentSeg(s, pf)).join('')}</b></p><ol class="choices s">${b.choices.map((c) => `<li><span class="ctl" aria-hidden="true"></span>${c.map((s) => studentSeg(s, pf)).join('')}</li>`).join('')}</ol>${extra}</div>`;
  }).join('');
  const tools = [pf.calculator && m.calc ? `${m.calc} calculator` : '', pf.spoken ? 'Read aloud' : ''].filter(Boolean);
  return `<div class="student"><div class="stools">${tools.length ? tools.map((t) => `<span class="stool">${esc(t)}</span>`).join('') : '<span class="muted">No tools for this profile</span>'}</div><h2>${esc(it.title)}</h2>${blocks}</div>`;
}
function pnpHTML() {
  const pf = S.pf; const ch = pnpChanges(S.item, pf);
  const cb = (k, label, sup) => `<label><input type="checkbox" class="qe-checkbox" data-pf="${k}" ${pf[k] ? 'checked' : ''}> ${label}${sup ? ` <span class="qn">${sup}</span>` : ''}</label>`;
  const sp = pf.spoken ? speech(S.item, pf.spoken, pf) : [];
  return `<div class="pnp"><div class="pnpside"><h2>Simulate PNP</h2>
    <div class="pfield"><label for="pf-preset">Profile</label><select class="qe-input" id="pf-preset">${Object.entries(PRESETS).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}<option value="custom" selected>As ticked below</option></select></div>
    <fieldset class="pset"><legend>This student needs</legend>
      ${cb('sign', 'Sign language', 'sign-language')}
      <div class="pfield"><label for="pf-spoken">Text-to-speech</label><select class="qe-input" id="pf-spoken"><option value="">No</option><option value="computer-read-aloud" ${pf.spoken === 'computer-read-aloud' ? 'selected' : ''}>Read-aloud tool</option><option value="screen-reader" ${pf.spoken === 'screen-reader' ? 'selected' : ''}>Screen reader</option></select><span class="qn">spoken</span></div>
      ${cb('glossary', 'Glossary', 'glossary-on-screen')}
      <div class="pfield"><label for="pf-tr">Translation into</label><select class="qe-input" id="pf-tr">${LANGS.map(([v, n]) => `<option value="${v}" ${pf.translate === v ? 'selected' : ''}>${v ? n : 'No translation'}</option>`).join('')}</select><span class="qn">keyword-translation</span></div>
      ${cb('simplified', 'Simpler wording', 'simplified-language-portions')}${cb('extra', 'Extra instructions', 'additional-directions')}${cb('kw', 'Key words emphasised', 'keyword-emphasis')}${cb('longdesc', 'Long descriptions', 'long-description')}${cb('audio', 'Audio description', 'audio-description')}${cb('hc', 'High contrast', 'high-contrast')}${cb('calculator', 'Calculator on screen', 'calculator-on-screen')}
    </fieldset><p class="help">Magnification, line reader, extra time and similar supports need nothing from the author; the player does them.</p></div>
    <div class="pnpmain"><section class="changes" aria-labelledby="ch-t"><h3 id="ch-t">What changes for this student</h3>${ch.length ? `<ul id="chlist">${ch.map((c) => `<li${c.startsWith('  ') ? ' class="sub"' : ''}>${esc(c.trim())}</li>`).join('')}</ul>` : '<p class="muted" id="chlist">Nothing: this question has no content for these supports.</p>'}</section>
    ${pf.spoken ? `<section class="readbar s" aria-label="What is read aloud"><div class="row"><b>${ico('i-speak')} Read aloud, as a ${pf.spoken === 'screen-reader' ? 'screen reader' : 'read-aloud tool'}</b><button class="qe-btn" type="button" id="pf-play">Play</button></div><ol class="saylist">${sp.map((u) => `<li class="${u.skipped ? 'skipped' : ''}">${u.skipped ? `<i>${esc(u.why)}</i>` : `“${esc(u.text)}”`}</li>`).join('')}</ol></section>` : ''}
    ${studentHTML(pf)}</div></div>`;
}

// ---------- accessibility check list ----------
function checkHTML() {
  const ps = a11yCheck(S.item);
  const icon = { e: ['i-error', 'Error', 'error'], w: ['i-warn', 'Warning', 'warning'], t: ['i-tip', 'Tip', 'info'] };
  return ps.map((p, k) => `<li class="chk-i sev-${p.sev}"><button type="button" class="chk-go" data-goto="${p.at}"><span class="sevl">${ico(icon[p.sev][0])} ${icon[p.sev][1]}</span> <span>${esc(p.text)}</span> <span class="qn-always">${esc(p.rule)}</span></button>${p.acts.map(([a, l, x], j) => `<button type="button" class="qe-btn small" data-act="${a}" data-at="${p.at}" data-x="${esc(x || '')}" data-pk="${k}-${j}">${esc(l)}</button>`).join('')}</li>`).join('') || `<li class="muted" style="padding:6px 12px">${ico('i-ok')} No accessibility problems found.</li>`;
}
function runAct(a, at, x) {
  if (a === 'decorative') return setDecorative(at, true);
  if (a === 'describe') { S.sel = { kind: 'img', key: at }; render(); $('#i-alt').focus(); return; }
  if (a === 'mathskip') { const b = blk(at); const si = b.segs.findIndex((s) => s.math); return setMathTts(at, si, 'computer-read-aloud'); }
  if (a === 'mathlabel') { const b = blk(at); const si = b.segs.findIndex((s) => s.math); S.sel = { kind: 'math', key: at, si }; render(); $('#m-say').focus(); return; }
  if (a === 'setlang') { snap(); S.item.lang = 'en'; changed('The language of the question is English (xml:lang="en").'); return; }
  if (a === 'linkall') { snap(); const w = glossWord(S.item, x); const n = markAll(w, 'cat', { cat: x }); changed(`“${w}” linked to the glossary in ${plural(n, 'more place')}.`); return; }
  if (a === 'unlink') { snap(); delete blk(at).cat; changed('Link removed.'); }
}
function setDecorative(id, on) { snap(); const b = blk(id); b.state = on ? 'decorative' : b.alt ? 'described' : 'needs'; S.sel = { kind: 'img', key: id }; changed(on ? 'The picture is decorative: alt="" and screen readers skip it. The ALT-01 error is gone.' : 'The picture is not decorative; give it a description.'); const n = $('#i-deco'); n && n.focus(); }
function setMathTts(key, si, v) { snap(); const s = segAt(key, si); if (v) s.tts = v; else delete s.tts; S.sel = { kind: 'math', key, si }; changed(v ? `The formula is ${TTS_SAY[v].toLowerCase()}.` : 'The formula is read aloud again.'); const n = $(`[data-math="${key}"][data-si="${si}"]`); n && n.focus(); }

// ---------- render & bind ----------
function renderPath() {
  const d = S.done; const it = S.item; const segs = it.blocks.flatMap((b) => allSegsKeyed(b).map((x) => x.s));
  d.p1 = d.p1 || it.blocks.some((b) => b.k === 'p' && b.cat && catById(it, b.cat) && catById(it, b.cat).cards.some((k) => k.support === 'sign-language' && (k.files || []).length));
  d.p2 = d.p2 || segs.some((s) => s.cat && catById(it, s.cat) && catById(it, s.cat).cards.some((k) => k.support === 'glossary-on-screen' && k.html));
  d.p3 = d.p3 || (S.listened && segs.some((s) => s.ssml && (s.ssml.sub || s.ssml['say-as'])));
  d.p4 = d.p4 || (it.blocks.some((b) => b.k === 'img' && b.state === 'decorative') && segs.some((s) => s.math && s.tts));
  d.p5 = d.p5 || it.mat.calc === 'basic';
  d.p6 = d.p6 || (S.view === 'pnp' && S.pf.sign && S.pf.spoken && pnpChanges(it, S.pf).some((c) => c.includes('sign language')));
  $$('#path li').forEach((li) => li.classList.toggle('done', !!d[li.dataset.s]));
}
function render() {
  const a = document.activeElement; const fid = a && a.id; const fk = a && a.dataset && (a.dataset.key || a.dataset.img || a.dataset.card || a.dataset.pf); const fm = a && a.dataset && a.dataset.math ? `[data-math="${a.dataset.math}"][data-si="${a.dataset.si}"]` : null;
  $('#readhost').innerHTML = readHTML();
  $('#desk').innerHTML = S.view === 'page' ? pageHTML() : S.view === 'pnp' ? pnpHTML() : `<pre class="xmlv" tabindex="0" aria-label="XML of the item">${esc(itemXML())}</pre>`;
  $('#pbody').innerHTML = propsHTML();
  $('#problems').innerHTML = checkHTML();
  $('#markupbtn').setAttribute('aria-pressed', String(S.markup)); $('#readbtn').setAttribute('aria-pressed', String(S.reading));
  $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === S.view)));
  const ps = a11yCheck(S.item); const e = ps.filter((p) => p.sev === 'e').length, w = ps.filter((p) => p.sev === 'w').length, t = ps.filter((p) => p.sev === 't').length;
  $('#sb-probs').innerHTML = !e && !w ? `<span class="ok-t">${ico('i-ok')} Accessible${t ? ` · ${plural(t, 'tip')}` : ''}</span>` : `${e ? `<span class="err-t">${ico('i-error')} ${plural(e, 'error')}</span>` : ''} ${w ? `<span class="warn-t">${ico('i-warn')} ${plural(w, 'warning')}</span>` : ''}${t ? ` · ${plural(t, 'tip')}` : ''}`;
  $('#chk-t').textContent = `Accessibility check · ${ps.length ? plural(ps.length, 'finding') : 'nothing found'}`;
  renderPath(); bind();
  if (document.activeElement === document.body) { const n = (fid && document.getElementById(fid)) || (fm && $(fm)) || (fk && ($(`[data-key="${fk}"]`) || $(`[data-img="${fk}"]`) || $(`[data-card="${fk}"]`) || $(`[data-pf="${fk}"]`))); n && n.focus(); }
}
function selectFrom(el) {
  if (el.dataset.img) S.sel = { kind: 'img', key: el.dataset.img };
  else if (el.dataset.math) S.sel = { kind: 'math', key: el.dataset.math, si: +el.dataset.si };
  else { const t = selTarget(); const key = el.dataset.key; if (t && !t.block && !t.err && t.si !== undefined && t.whole) { const s = segAt(t.key, t.si); S.sel = s.cat || s.ssml || s.tts || s.kw || s.lang ? { kind: 'seg', key: t.key, si: t.si } : { kind: 'block', key }; } else S.sel = { kind: 'block', key }; }
  $('#pbody').innerHTML = propsHTML(); bindProps();
  $$('.blk').forEach((b) => b.classList.toggle('cur', S.sel.key && S.sel.key.split(':')[0] === b.dataset.b));
  // margin: refresh the add-button for the current block only
  $$('.margin-c').forEach((m, i) => { const b = S.item.blocks[i - 1]; if (b && S.markup) { const h = balloons(b); m.innerHTML = h; if (h) { m.setAttribute('role', 'group'); m.setAttribute('aria-label', `Notes for ${BLOCKNAME(b, S.item)}`); } else { m.removeAttribute('role'); m.removeAttribute('aria-label'); } } }); bindBalloons();
}
function bindBalloons() {
  $$('[data-addalt]').forEach((b) => b.onclick = () => altDialog(b.dataset.addalt));
  $$('[data-card]').forEach((b) => b.onclick = () => { const [cat, sup] = b.dataset.card.split('|'); const it = S.item; const c = catById(it, cat); const k = c.cards.find((x) => x.support === sup); const owner = it.blocks.find((x) => x.cat === cat); if (owner) altDialog(owner.id, null, k); else { const sk = it.blocks.flatMap((x) => allSegsKeyed(x)).find((x) => x.s.cat === cat); const t = { key: sk.key, si: sk.si, text: sk.s.t, whole: true }; if (sup === 'keyword-translation') translateDialog(t); else glossaryEdit(t, cat); } });
  $$('[data-pron]').forEach((b) => b.onclick = () => { const [key, si] = b.dataset.pron.split('|'); pronDialog({ key, si: +si, text: segAt(key, +si).t, whole: true }); });
  $$('[data-skipnote]').forEach((b) => b.onclick = () => { const [key, si] = b.dataset.skipnote.split('|'); const s = segAt(key, +si); S.sel = s.math ? { kind: 'math', key, si: +si } : { kind: 'seg', key, si: +si }; render(); const r = $('input[name="' + (s.math ? 'm-tts' : 's-tts') + '"]:checked'); r && r.focus(); });
}
function glossaryEdit(t, cat) {
  const k = catById(S.item, cat).cards.find((x) => x.support === 'glossary-on-screen');
  openDialog(dlg(`Glossary: “${esc(t.text)}”`, `<label class="qe-field"><span>Definition</span><textarea class="qe-input" id="g-def" rows="3">${esc(k.html)}</textarea></label>`, 520, '<button class="qe-btn" type="button" id="g-del">Remove from the glossary</button>'));
  $('#dlg-cancel').onclick = () => closeDialog();
  $('#g-del').onclick = () => { snap(); const c = catById(S.item, cat); c.cards = c.cards.filter((x) => x !== k); if (!c.cards.length) { S.item.catalogs = S.item.catalogs.filter((x) => x !== c); allKeys().forEach((key) => arr(key).forEach((s) => { if (s.cat === cat) delete s.cat; })); } closeDialog(); changed(`“${t.text}” removed from the glossary.`); };
  $('#dlg-ok').onclick = () => { const v = $('#g-def').value.trim(); if (!v) return; snap(); k.html = v; closeDialog(); changed('Definition saved.'); };
  $('#g-def').focus();
}
function bind() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  $$('.ed').forEach((ed) => {
    ed.addEventListener('beforeinput', (e) => { e.preventDefault(); say('Editing the text is step 2; here you add accessibility to it. Select words and press Shift+F10.'); });
    ed.onfocus = () => selectFrom(ed); ed.onmouseup = () => selectFrom(ed); ed.onkeyup = (e) => { if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') selectFrom(ed); };
    ed.oncontextmenu = (e) => { e.preventDefault(); const r = $('#win').getBoundingClientRect(); contextMenu(e.clientX - r.left, e.clientY - r.top); };
  });
  $$('[data-img], [data-math]').forEach((el) => { el.onfocus = () => selectFrom(el); el.onclick = () => { el.focus(); selectFrom(el); }; el.oncontextmenu = (e) => { e.preventDefault(); el.focus(); const r = $('#win').getBoundingClientRect(); contextMenu(e.clientX - r.left, e.clientY - r.top); }; });
  bindBalloons();
  $$('.chk-go').forEach((b) => b.onclick = () => { const at = b.dataset.goto; S.view = 'page'; render(); if (at === 'item') { S.sel = { kind: 'item' }; render(); $('#it-lang').focus(); return; } const img = $(`[data-img="${at}"]`); if (img) { img.focus(); return; } const ed = $(`[data-key="${at}"]`); ed && ed.focus(); });
  $$('[data-act]').forEach((b) => b.onclick = () => runAct(b.dataset.act, b.dataset.at, b.dataset.x));
  // read aloud
  on('r-mode', 'onchange', (e) => { S.rmode = e.target.value; render(); say(S.rmode === 'screen-reader' ? 'As a screen reader: “not by read-aloud tools” is read, “not by screen readers” is skipped.' : 'As a read-aloud tool.'); });
  on('r-play', 'onclick', () => { const l = speech(S.item, S.rmode).filter((u) => !u.skipped); const ok = speak(l); say(ok ? 'Reading aloud.' : `No voice in this browser. It would say: ${speechText(l)}`); });
  on('r-stop', 'onclick', () => { try { speechSynthesis.cancel(); } catch (e) { /* none */ } say('Stopped.'); });
  on('r-close', 'onclick', () => { S.reading = false; render(); $('#readbtn').focus(); });
  // pnp
  $$('[data-pf]').forEach((c) => c.onchange = () => { S.pf[c.dataset.pf] = c.checked; render(); sayChanges(); });
  on('pf-spoken', 'onchange', (e) => { S.pf.spoken = e.target.value; render(); sayChanges(); });
  on('pf-tr', 'onchange', (e) => { S.pf.translate = e.target.value; render(); sayChanges(); });
  on('pf-preset', 'onchange', (e) => { const p = PRESETS[e.target.value]; if (!p) return; Object.keys(S.pf).forEach((k) => { S.pf[k] = typeof S.pf[k] === 'string' ? '' : false; }); Object.assign(S.pf, p[1]); render(); $('#pf-preset').value = e.target.value; sayChanges(p[0]); });
  on('pf-play', 'onclick', () => { const l = speech(S.item, S.pf.spoken, S.pf).filter((u) => !u.skipped); const ok = speak(l); say(ok ? 'Reading aloud.' : `No voice in this browser. It would say: ${speechText(l)}`); });
  bindProps();
}
function sayChanges(name) { const ch = pnpChanges(S.item, S.pf).filter((c) => !c.startsWith('  ')); say(`${name ? name + ': ' : ''}${ch.length ? plural(ch.length, 'change') + '. ' + ch.join('. ') : 'nothing changes'}.`); }
function bindProps() {
  const on = (id, ev, fn) => { const e = $('#' + id); if (e) e[ev] = fn; };
  const s = S.sel; const keep = (sel) => { const n = $(sel); n && n.focus(); };
  on('it-lang', 'onchange', (e) => { snap(); S.item.lang = e.target.value; changed(e.target.value ? `The question is in ${langName(e.target.value)} (xml:lang).` : 'Language not set.'); keep('#it-lang'); });
  on('it-mat', 'onclick', matDialog);
  if (s.kind === 'img') {
    const b = blk(s.key);
    on('i-alt', 'onchange', (e) => { snap(); const v = e.target.value.trim(); b.alt = v; b.state = v ? 'described' : 'needs'; changed(v ? `Description saved: “${v}”.` : 'No description: ALT-01.'); keep('#i-alt'); });
    on('i-deco', 'onchange', (e) => setDecorative(b.id, e.target.checked));
    on('i-long', 'onclick', () => altDialog(b.id, 'long-description'));
  }
  if (s.kind === 'math') {
    const seg = segAt(s.key, s.si);
    on('m-say', 'onchange', (e) => { snap(); const v = e.target.value.trim(); if (v) seg.alabel = v; else delete seg.alabel; changed(v ? `The formula is read as “${v}”.` : 'The formula is read as MathML.'); keep('#m-say'); });
    $$('input[name="m-tts"]').forEach((r) => r.onchange = () => setMathTts(s.key, s.si, r.value));
    on('m-listen', 'onclick', () => { const t = seg.alabel || 'v equals s divided by t'; const ok = speak([{ text: t }]); say(seg.tts ? `${ok ? '' : 'No voice in this browser. '}A read-aloud tool skips it; a screen reader says “${t}”.` : `${ok ? 'Speaking' : 'No voice in this browser; it would say'}: “${t}”.`); });
  }
  if (s.kind === 'seg') {
    const seg = segAt(s.key, s.si); const t = { key: s.key, si: s.si, text: seg.t, whole: true };
    on('s-lang', 'onchange', (e) => { snap(); if (e.target.value) seg.lang = e.target.value; else delete seg.lang; changed(`“${seg.t}” is in ${langName(e.target.value) || 'the language of the question'}.`); keep('#s-lang'); });
    $$('input[name="s-tts"]').forEach((r) => r.onchange = () => { snap(); if (r.value) seg.tts = r.value; else delete seg.tts; changed(`“${seg.t}”: ${TTS_SAY[r.value].toLowerCase()}.`); keep(`input[name="s-tts"][value="${r.value}"]`); });
    on('s-pron', 'onclick', () => pronDialog(t)); on('s-gloss', 'onclick', () => (seg.cat && catById(S.item, seg.cat) && catById(S.item, seg.cat).cards.some((k) => k.support === 'glossary-on-screen') ? glossaryEdit(t, seg.cat) : glossaryDialog(t)));
    on('s-trans', 'onclick', () => translateDialog(t));
    on('s-kw', 'onchange', (e) => { snap(); if (e.target.checked) seg.kw = true; else delete seg.kw; changed(e.target.checked ? `“${seg.t}” is emphasised for key-word emphasis.` : 'Not emphasised.'); keep('#s-kw'); });
  }
  if (s.kind === 'block' || s.kind === 'img') {
    const b = blk(s.key.split(':')[0]);
    on('b-alt', 'onclick', () => altDialog(b.id));
    on('b-lang', 'onchange', (e) => { snap(); if (e.target.value) b.lang = e.target.value; else delete b.lang; changed(`${BLOCKNAME(b, S.item)} is in ${langName(e.target.value) || 'the language of the question'}.`); keep('#b-lang'); });
    $$('input[name="b-tts"]').forEach((r) => r.onchange = () => { snap(); if (r.value) b.tts = r.value; else delete b.tts; changed(`${BLOCKNAME(b, S.item)}: ${TTS_SAY[r.value].toLowerCase()}.`); keep(`input[name="b-tts"][value="${r.value}"]`); });
    const A = () => (b.aria = b.aria || {});
    const da = $('#d-aria'); if (da) da.ontoggle = () => { S.open.aria = da.open; };
    on('a-label', 'onchange', (e) => { snap(); A().label = e.target.value.trim(); changed(e.target.value.trim() ? `Screen readers say “${e.target.value.trim()}” for ${BLOCKNAME(b, S.item)}.` : 'No label.'); keep('#a-label'); });
    on('a-desc', 'onchange', (e) => { snap(); A().describedby = e.target.value; changed(e.target.value ? `${BLOCKNAME(b, S.item)} is described by ${BLOCKNAME(blk(e.target.value), S.item)} (aria-describedby).` : 'Not described by anything.'); keep('#a-desc'); });
    on('a-live', 'onchange', (e) => { snap(); A().live = e.target.value; changed('Saved.'); keep('#a-live'); });
    on('a-hidden', 'onchange', (e) => { snap(); A().hidden = e.target.checked; changed(e.target.checked ? `${BLOCKNAME(b, S.item)} is hidden from screen readers but still visible.` : 'Visible to screen readers.'); keep('#a-hidden'); });
    on('a-crole', 'onchange', (e) => { snap(); b.crole = e.target.value; changed('Saved.'); keep('#a-crole'); });
    on('a-role', 'onchange', (e) => { snap(); A().role = e.target.value.trim(); changed('Saved.'); keep('#a-role'); });
  }
}
function wire() {
  $$('[data-view]').forEach((b) => b.onclick = () => { S.view = b.dataset.view; render(); b.focus(); if (S.view === 'pnp') sayChanges(); });
  $('#qnbtn').onclick = (e) => { const v = !$('#win').classList.contains('show-qn'); $('#win').classList.toggle('show-qn', v); e.currentTarget.setAttribute('aria-pressed', String(v)); };
  $('#markupbtn').onclick = () => { S.markup = !S.markup; render(); $('#markupbtn').focus(); say(S.markup ? 'Alternatives and reading notes shown in the margin.' : 'Markup hidden.'); };
  $('#readbtn').onclick = () => { S.reading = !S.reading; S.view = 'page'; render(); const p = $('#r-play'); p ? p.focus() : $('#readbtn').focus(); if (S.reading) say(`Read aloud: ${speechText(speech(S.item, S.rmode))}`); };
  $('#altbtn').onclick = () => { const id = S.sel.key ? S.sel.key.split(':')[0] : 'p1'; altDialog(id); };
  $('#altbtn').onmousedown = (e) => e.preventDefault();
  $('#matbtn').onclick = matDialog;
  document.addEventListener('keydown', (e) => {
    if (!$('#scrim').hidden) return;
    if ((e.shiftKey && e.key === 'F10') || e.key === 'ContextMenu') { const a = document.activeElement; if (a && (a.closest('.ed') || a.dataset.img || a.dataset.math)) { e.preventDefault(); const r = a.getBoundingClientRect(), w = $('#win').getBoundingClientRect(); const sel = getSelection(); let x = r.left - w.left + 20, y = r.bottom - w.top; if (sel.rangeCount && a.closest('.ed')) { const rr = sel.getRangeAt(0).getBoundingClientRect(); if (rr.width || rr.height) { x = rr.left - w.left; y = rr.bottom - w.top + 2; } } contextMenu(x, y); } return; }
    if (e.ctrlKey && e.altKey && (e.code === 'KeyM')) { e.preventDefault(); $('#altbtn').click(); return; }
    if (e.ctrlKey && e.altKey && e.code === 'KeyG') { e.preventDefault(); const t = selTarget(); if (t && !t.block && !t.err && !t.math) glossaryDialog(t); return; }
    if (e.ctrlKey && e.altKey && e.code === 'Space') { e.preventDefault(); $('#readbtn').click(); return; }
    if (e.key === 'F6') { e.preventDefault(); const regs = [$('.blk.cur .ed') || $('.ed') || $('#desk'), $('#problems button') || $('#problems'), $('#pbody input, #pbody select, #pbody button, #pbody textarea')]; const k = regs.findIndex((r) => r && r.contains(document.activeElement) || r === document.activeElement); const n = regs[(k + (e.shiftKey ? regs.length - 1 : 1)) % regs.length]; n && n.focus(); return; }
    if (e.key === 'Escape' && $('#menuhost').innerHTML) { closeMenu(true); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && !e.target.closest('input, textarea')) { e.preventDefault(); undo(); }
  });
  document.addEventListener('mousedown', (e) => { if ($('#menuhost').innerHTML && !e.target.closest('#menuhost')) closeMenu(false); });
  $('#fillone').onclick = () => FILL[$('#fillsel').value]();
  $('#fillall').onclick = () => { ['1', '2', '3', '4', '5', '6'].forEach((k) => FILL[k]()); say('All six paths filled in.'); };
}
const findSeg = (word) => { for (const key of allKeys()) { const list = arr(key); for (let si = 0; si < list.length; si++) { const s = list[si]; if (s.math) continue; const i = s.t.indexOf(word); if (i >= 0) return { key, si, a: i, z: i + word.length, text: word, whole: i === 0 && word.length === s.t.length }; } } return null; };
const FILL = {
  1() { const b = blk('p1'); if (b.cat) return; snap(); const c = ensureCat('alt-p1'); setCard(c, { support: 'sign-language', files: ['media/anna-ngt.mp4'], lang: '' }); b.cat = 'alt-p1'; changed(); },
  2() { if (S.item.catalogs.some((c) => c.id.startsWith('glossary'))) return; snap(); const t = findSeg('average speed'); const c = ensureCat('glossary-average-speed'); setCard(c, { support: 'glossary-on-screen', html: 'The total distance divided by the total time.' }); claim(t, { cat: c.id }); markAll('average speed', 'cat', { cat: c.id }); changed(); },
  3() { if (allKeys().some((k) => arr(k).some((s) => s.ssml))) return; snap(); const t = findSeg('km/h'); const x = { sub: { alias: 'kilometres per hour' } }; claim(t, { ssml: x }); markAll('km/h', 'ssml', () => ({ ssml: { sub: { alias: 'kilometres per hour' } } })); S.listened = true; changed(); },
  4() { snap(); blk('img1').state = 'decorative'; blk('p2').segs.find((s) => s.math).tts = 'computer-read-aloud'; changed(); },
  5() { snap(); S.item.mat.calc = 'basic'; changed(); },
  6() { if (!blk('p1').cat) FILL[1](); S.view = 'pnp'; Object.assign(S.pf, PRESETS.signtts[1]); render(); },
};
init(); wire(); render();
