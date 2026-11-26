// Paste kit for the item document plane (design step 2, ADR 0019 point 4).
// A reduced ProseMirror schema of the QTI 3 item body + the clipboard pre-pass + a QTI serializer.
// Used by the prototype (bundled as ../pastekit.js) and by paste.test.mjs (Node + jsdom).
// The production schema lives in packages/editor; this file is the executable part of vlak.md.

import { Schema, DOMParser as PMDOMParser, DOMSerializer, Fragment } from 'prosemirror-model';

const keep = (dom, names) => { const a = {}; for (const n of names) { const v = dom.getAttribute(n); if (v != null) a[n] = v; } return a; };
const common = { lang: { default: null }, dir: { default: null }, cls: { default: null }, id: { default: null }, pasteNote: { default: null } };
const commonAttrs = (dom) => {
  const lang = dom.getAttribute('lang');
  const dir = dom.getAttribute('dir');
  const cls = (dom.getAttribute('class') || '').split(/\s+/).filter((c) => /^qti-/.test(c)).join(' ') || null;
  return { lang: lang != null ? lang.toLowerCase() : null, dir: dir === 'rtl' ? 'rtl' : null, cls, pasteNote: dom.getAttribute('data-paste-note') };
};
const commonOut = (n) => {
  const a = {};
  if (n.attrs.lang != null) a.lang = n.attrs.lang;
  if (n.attrs.dir) a.dir = n.attrs.dir;
  if (n.attrs.cls) a.class = n.attrs.cls;
  if (n.attrs.id) a.id = n.attrs.id;
  if (n.attrs.pasteNote) a['data-paste-note'] = n.attrs.pasteNote; // editor-only, never serialized to QTI
  return a;
};
// Heading 1-3 in the UI = h2-h4 by default (ADR 0019 point 6). Pasted h1 becomes "Heading 1".
export const headingShift = { value: 1 };

export const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: {
      group: 'block', content: 'inline*', attrs: { ...common },
      parseDOM: [{ tag: 'p', getAttrs: commonAttrs }, { tag: 'address', getAttrs: commonAttrs }],
      toDOM: (n) => ['p', commonOut(n), 0],
    },
    heading: {
      group: 'block', content: 'inline*', defining: true, attrs: { level: { default: 2 }, ...common },
      parseDOM: [1, 2, 3, 4, 5, 6].map((l) => ({ tag: 'h' + l, getAttrs: (d) => ({ level: Math.min(6, l + headingShift.value), ...commonAttrs(d) }) })),
      toDOM: (n) => ['h' + n.attrs.level, commonOut(n), 0],
    },
    blockquote: { group: 'block', content: '(paragraph | heading | bullet_list | ordered_list)+', attrs: { ...common }, parseDOM: [{ tag: 'blockquote', getAttrs: commonAttrs }], toDOM: (n) => ['blockquote', commonOut(n), 0] },
    code_block: { group: 'block', content: 'text*', marks: '', code: true, attrs: { ...common }, parseDOM: [{ tag: 'pre', preserveWhitespace: 'full', getAttrs: commonAttrs }], toDOM: (n) => ['pre', commonOut(n), 0] },
    horizontal_rule: { group: 'block', parseDOM: [{ tag: 'hr' }], toDOM: () => ['hr'] },
    bullet_list: { group: 'block', content: 'list_item+', attrs: { ...common }, parseDOM: [{ tag: 'ul', getAttrs: commonAttrs }], toDOM: (n) => ['ul', commonOut(n), 0] },
    ordered_list: { group: 'block', content: 'list_item+', attrs: { ...common }, parseDOM: [{ tag: 'ol', getAttrs: commonAttrs }], toDOM: (n) => ['ol', commonOut(n), 0] },
    list_item: { content: 'paragraph (paragraph | bullet_list | ordered_list)*', defining: true, attrs: { ...common }, parseDOM: [{ tag: 'li', getAttrs: commonAttrs }], toDOM: (n) => ['li', commonOut(n), 0] },
    table: { group: 'block', content: 'table_row+', tableRole: 'table', isolating: true, attrs: { ...common }, parseDOM: [{ tag: 'table', getAttrs: commonAttrs }], toDOM: (n) => ['table', commonOut(n), ['tbody', 0]] },
    table_row: { content: '(table_cell | table_header)+', tableRole: 'row', parseDOM: [{ tag: 'tr' }], toDOM: () => ['tr', 0] },
    table_cell: { content: 'block+', tableRole: 'cell', isolating: true, attrs: { colspan: { default: 1 }, rowspan: { default: 1 }, ...common },
      parseDOM: [{ tag: 'td', getAttrs: (d) => ({ colspan: +d.getAttribute('colspan') || 1, rowspan: +d.getAttribute('rowspan') || 1, ...commonAttrs(d), header: undefined }) }],
      toDOM: (n) => ['td', cellOut(n), 0] },
    table_header: { content: 'block+', tableRole: 'header_cell', isolating: true, attrs: { colspan: { default: 1 }, rowspan: { default: 1 }, scope: { default: null }, ...common },
      parseDOM: [{ tag: 'th', getAttrs: (d) => ({ colspan: +d.getAttribute('colspan') || 1, rowspan: +d.getAttribute('rowspan') || 1, scope: d.getAttribute('scope'), ...commonAttrs(d) }) }],
      toDOM: (n) => ['th', { ...cellOut(n), ...(n.attrs.scope ? { scope: n.attrs.scope } : {}) }, 0] },
    text: { group: 'inline' },
    image: {
      group: 'inline', inline: true, atom: true, draggable: true,
      attrs: { src: { default: '' }, alt: { default: '' }, width: { default: null }, needsDescription: { default: false }, missingData: { default: false } },
      parseDOM: [{ tag: 'img[src]', getAttrs: (d) => {
        const alt = d.getAttribute('alt');
        const w = parseInt(d.getAttribute('width'), 10);
        // never invent alt: Word/Office defaults and auto-generated descriptions do not count
        const usable = alt && alt.trim() && !/^(picture|image|afbeelding|grafik|clip_image)\s*\d*$/i.test(alt.trim()) && !/description automatically generated/i.test(alt);
        const src = d.getAttribute('src') || '';
        return { src, alt: usable ? alt.trim() : '', width: Number.isFinite(w) ? String(w) : null, needsDescription: !usable, missingData: /^(file:|blob:|webkit-fake-url:|cid:)/i.test(src) };
      } }],
      toDOM: (n) => ['img', { src: n.attrs.src, alt: n.attrs.alt, ...(n.attrs.width ? { width: n.attrs.width } : {}), ...(n.attrs.needsDescription ? { 'data-qte-needs-description': 'true' } : {}) }],
    },
    hard_break: { group: 'inline', inline: true, selectable: false, parseDOM: [{ tag: 'br' }], toDOM: () => ['br'] },
  },
  marks: {
    // ADR 0016: b/i from outside become strong/em. Google Docs wrapper <b style="font-weight:normal"> is not bold.
    strong: { parseDOM: [
      { tag: 'strong' },
      { tag: 'b', getAttrs: (d) => (/font-weight\s*:\s*(normal|[1-5]00)\b/i.test(d.getAttribute('style') || '') ? false : null) },
      { style: 'font-weight', getAttrs: (v) => (/^(bold|bolder|[6-9]00)$/.test(String(v).trim()) ? null : false) },
    ], toDOM: () => ['strong', 0] },
    em: { parseDOM: [{ tag: 'em' }, { tag: 'i' }, { style: 'font-style', getAttrs: (v) => (/italic|oblique/.test(v) ? null : false) }], toDOM: () => ['em', 0] },
    underline: { parseDOM: [
      { tag: 'u' }, { tag: 'ins' }, { tag: 'span.qti-underline' },
      { style: 'text-decoration', getAttrs: (v) => (/underline/.test(v) ? null : false) },
      { style: 'text-decoration-line', getAttrs: (v) => (/underline/.test(v) ? null : false) },
    ], toDOM: () => ['span', { class: 'qti-underline' }, 0] },
    sup: { excludes: 'sub', parseDOM: [{ tag: 'sup' }, { style: 'vertical-align', getAttrs: (v) => (/super/.test(v) ? null : false) }], toDOM: () => ['sup', 0] },
    sub: { excludes: 'sup', parseDOM: [{ tag: 'sub' }, { style: 'vertical-align', getAttrs: (v) => (/^sub/.test(v) ? null : false) }], toDOM: () => ['sub', 0] },
    code: { parseDOM: [{ tag: 'code' }, { tag: 'kbd' }, { tag: 'samp' }, { tag: 'tt' }], toDOM: () => ['code', 0] },
    link: { attrs: { href: {} }, inclusive: false,
      parseDOM: [{ tag: 'a[href]', getAttrs: (d) => { const h = d.getAttribute('href'); return /^(https?:|mailto:)/i.test(h) ? { href: h } : false; } }],
      toDOM: (m) => ['a', { href: m.attrs.href }, 0] },
    lang: { attrs: { lang: {} }, excludes: '', parseDOM: [{ tag: 'span[lang]', getAttrs: (d) => ({ lang: d.getAttribute('lang').toLowerCase() }) }], toDOM: (m) => ['span', { lang: m.attrs.lang }, 0] },
  },
});
function cellOut(n) { const a = commonOut(n); if (n.attrs.colspan > 1) a.colspan = String(n.attrs.colspan); if (n.attrs.rowspan > 1) a.rowspan = String(n.attrs.rowspan); return a; }

/* ------------------------------------------------------------------
   Pre-pass on the clipboard DOM (before parseDOM): things a parse rule cannot see.
   Returns counts for the paste report. Never touches text content, only wrappers.
   ------------------------------------------------------------------ */
export function prepass(doc, opts = {}) {
  const itemLang = (opts.itemLang || 'en').toLowerCase();
  const R = { source: 'web page', kept: {}, changed: {}, removed: {}, needDescription: 0, missingData: 0, notes: 0 };
  const add = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
  const body = doc.body;
  const html = body.innerHTML;
  if (/docs-internal-guid/.test(html)) R.source = 'Google Docs';
  else if (/urn:schemas-microsoft-com:office|class="?Mso|mso-/i.test(doc.documentElement.outerHTML)) R.source = 'Word';
  else if (!/<[a-z]/i.test(html)) R.source = 'plain text';

  // 1. Google Docs wrapper: <b style="font-weight:normal" id="docs-internal-guid-…"> → unwrap
  for (const w of [...body.querySelectorAll('[id^="docs-internal-guid"]')]) unwrap(w);
  // Google Docs puts <p> inside <li>: fine for the schema. Drop dir="ltr" noise.
  for (const e of [...body.querySelectorAll('[dir="ltr"]')]) e.removeAttribute('dir');

  // 2. Word list markers and conditional content
  for (const e of [...body.querySelectorAll('[style*="mso-list:Ignore"], [style*="mso-list: Ignore"]')]) e.remove();
  // Word lists: consecutive <p style="mso-list:lN levelM lfoK"> → ul/ol with nesting
  const paras = [...body.querySelectorAll('p')].filter((p) => /mso-list:\s*l\d+\s+level\d+/i.test(p.getAttribute('style') || ''));
  const done = new Set();
  for (const p of paras) {
    if (done.has(p)) continue;
    const run = [p];
    let n = p.nextElementSibling;
    while (n && paras.includes(n)) { run.push(n); n = n.nextElementSibling; }
    run.forEach((x) => done.add(x));
    const root = { level: 0, el: null, children: [] };
    const stack = [root];
    for (const item of run) {
      const level = +(/level(\d+)/i.exec(item.getAttribute('style'))[1]);
      const ordered = item.getAttribute('data-qte-marker') === 'ol';
      while (stack.length > 1 && stack[stack.length - 1].level > level) stack.pop();
      let list = stack[stack.length - 1];
      if (list.level < level) {
        const el = doc.createElement(ordered ? 'ol' : 'ul');
        if (list === root) { item.before(el); root.el = root.el || el; }
        else { const lastLi = list.el.lastElementChild; (lastLi || list.el).appendChild(el); }
        list = { level, el, children: [] }; stack.push(list);
      }
      const li = doc.createElement('li');
      const pp = doc.createElement('p');
      while (item.firstChild) pp.appendChild(item.firstChild);
      li.appendChild(pp); list.el.appendChild(li); item.remove();
    }
    add(R.changed, 'Word list → list', 1);
  }

  // 3. Things QTI has no element for: keep text, drop formatting, count
  const count = (sel, key, bucket = R.removed) => { const n = body.querySelectorAll(sel).length; if (n) add(bucket, key, n); return n; };
  for (const s of [...body.querySelectorAll('s, strike, del, [style*="line-through"]')]) {
    const block = s.closest('p, li, td, th, h1, h2, h3, h4, h5, h6');
    if (block) { block.setAttribute('data-paste-note', 'Strike-through was removed here. Check that the sentence still says what you mean.'); R.notes++; }
    add(R.removed, 'strike-through (text kept)');
    if (/^(s|strike|del)$/i.test(s.tagName)) unwrap(s); else s.style.textDecoration = s.style.textDecoration.replace('line-through', '');
  }
  for (const m of [...body.querySelectorAll('mark')]) { add(R.removed, 'highlight (text kept)'); unwrap(m); }
  const styled = [...body.querySelectorAll('[style]')];
  let colours = 0, fonts = 0, highlights = 0;
  for (const e of styled) {
    const st = e.getAttribute('style');
    if (/(^|;)\s*color\s*:\s*(?!#000000|black|rgb\(0,\s*0,\s*0\)|windowtext|inherit)/i.test(st)) colours++;
    if (/background(-color)?\s*:\s*(?!transparent|white|#fff\b|#ffffff)/i.test(st) || /mso-highlight/i.test(st)) highlights++;
    if (/font-family|font-size|mso-bidi-font/i.test(st)) fonts++;
  }
  if (colours) add(R.removed, 'colours', colours);
  if (highlights) add(R.removed, 'highlight (text kept)', highlights);
  if (fonts) add(R.removed, 'fonts and sizes', fonts);
  count('font', 'old font tags');
  count('svg, canvas, iframe, object, embed', 'drawings and embedded content');
  count('input, select, textarea, button', 'form fields');
  count('u, ins, [style*="underline"]', 'underline → Underline style (qti-underline)', R.changed);
  count('b:not([id^="docs-internal-guid"]), [style*="font-weight:700"], [style*="font-weight: 700"]', 'bold → strong', R.changed);
  count('i, [style*="font-style:italic"], [style*="font-style: italic"]', 'italic → em', R.changed);
  count('[style*="vertical-align:super"], [style*="vertical-align: super"], [style*="vertical-align:sub"], [style*="vertical-align: sub"]', 'raised/lowered text → sup/sub', R.changed);
  for (const e of [...body.querySelectorAll('svg, canvas, iframe, object, embed, input, select, textarea, button')]) e.remove();
  if (body.querySelector('h1, h2, h3, h4, h5, h6')) add(R.changed, 'headings → Heading 1-3 (h2-h4)');

  // 4. Language: keep lang that differs from the item; drop lang equal to it (Word marks every run)
  for (const e of [...body.querySelectorAll('[lang]')]) {
    const l = e.getAttribute('lang').toLowerCase();
    if (l.split('-')[0] === itemLang.split('-')[0]) e.removeAttribute('lang');
    else { e.setAttribute('lang', l); add(R.kept, 'language ' + l); }
  }
  // xml:lang from outside → lang (ADR 0016: write lang only)
  for (const e of [...body.querySelectorAll('[xml\\:lang]')]) { if (!e.hasAttribute('lang')) e.setAttribute('lang', e.getAttribute('xml:lang').toLowerCase()); e.removeAttribute('xml:lang'); }

  // 5. Word tables: a header row marked by Word ("Repeat as header row" → thead, or mso-yfti-firstrow with bold cells) → th
  for (const t of [...body.querySelectorAll('table')]) {
    const head = t.querySelector('thead tr');
    if (head) for (const c of [...head.children]) if (c.tagName === 'TD') { const th = doc.createElement('th'); th.setAttribute('scope', 'col'); while (c.firstChild) th.appendChild(c.firstChild); c.replaceWith(th); }
    for (const th of [...t.querySelectorAll('th')]) if (!th.getAttribute('scope') && th.closest('thead')) th.setAttribute('scope', 'col');
    add(R.kept, 'tables');
  }

  // 6. Pictures: counted after parse (needsDescription/missingData)
  // 7. Links that cannot work in an item (file:, Word bookmarks) lose the link, keep the text
  for (const a of [...body.querySelectorAll('a[href]')]) if (!/^(https?:|mailto:)/i.test(a.getAttribute('href'))) { add(R.removed, 'links to local files or bookmarks (text kept)'); unwrap(a); }
  // a link is underlined by the player already: the underline styling inside a link is not "underline"
  for (const e of [...body.querySelectorAll('a [style*="underline"], a[style*="underline"]')]) { e.style.textDecoration = 'none'; e.style.textDecorationLine = 'none'; }
  for (const u of [...body.querySelectorAll('a u')]) unwrap(u);
  return R;
}
function unwrap(el) { const p = el.parentNode; if (!p) return; while (el.firstChild) p.insertBefore(el.firstChild, el); p.removeChild(el); }

/* Mark list items whose Word marker was a number/letter, before the marker spans are removed. */
export function markWordListTypes(doc) {
  for (const p of [...doc.body.querySelectorAll('p')]) {
    if (!/mso-list:\s*l\d+/i.test(p.getAttribute('style') || '')) continue;
    const ign = p.querySelector('[style*="mso-list:Ignore"], [style*="mso-list: Ignore"]');
    const t = ign ? ign.textContent.replace(/ /g, ' ').trim() : '';
    p.setAttribute('data-qte-marker', /^([0-9]+|[a-z]|[ivxlc]+)[.)]$/i.test(t) ? 'ol' : 'ul');
  }
}

/* Full pipeline: HTML string → ProseMirror slice + report. `DOMParserImpl` is window.DOMParser (browser or jsdom). */
export function parseClipboard(html, text, opts = {}) {
  const DP = opts.DOMParserImpl || globalThis.DOMParser;
  let doc, R;
  if (html && /<[a-z!]/i.test(html)) {
    doc = new DP().parseFromString(html, 'text/html');
    markWordListTypes(doc);
    R = prepass(doc, opts);
  } else {
    doc = new DP().parseFromString('<body></body>', 'text/html');
    for (const para of String(text || '').split(/\r?\n\s*\r?\n/)) { if (!para.trim()) continue; const p = doc.createElement('p'); p.textContent = para.replace(/\s*\r?\n\s*/g, ' '); doc.body.appendChild(p); }
    R = { source: 'plain text', kept: { 'text only': 1 }, changed: {}, removed: {}, needDescription: 0, missingData: 0, notes: 0 };
  }
  const pm = PMDOMParser.fromSchema(schema);
  let slice = pm.parseSlice(doc.body, { preserveWhitespace: false });
  slice = normalizeTop(slice);
  // second pass on the model: pictures, counts of what stayed
  let paras = 0, lists = 0, items = 0, tables = 0;
  slice.content.descendants((n) => {
    if (n.type.name === 'paragraph') paras++;
    if (n.type.name === 'bullet_list' || n.type.name === 'ordered_list') lists++;
    if (n.type.name === 'list_item') items++;
    if (n.type.name === 'table') tables++;
    if (n.type.name === 'image') { if (n.attrs.needsDescription) R.needDescription++; if (n.attrs.missingData) R.missingData++; }
  });
  R.counts = { paragraphs: paras, lists, listItems: items, tables };
  return { slice, report: R };
}

/* The item body holds only blocks (spec-brief valkuil 1). A slice that mixes blocks and loose inline
   content (Google Docs puts <br> between blocks) gets its inline runs wrapped in paragraphs; runs
   that are only line breaks are dropped. A purely inline slice stays inline (pasted into a sentence). */
function isBlank(n) { let atom = false; n.descendants((c) => { if (c.type.name === 'image') atom = true; }); return !atom && !n.textContent.replace(/[\s\u00a0]/g, ''); }
function normalizeTop(slice) {
  const nodes = []; slice.content.forEach((n) => { if (!(n.type.name === 'paragraph' && isBlank(n))) nodes.push(n); }); // Word spacing lines: no empty extras
  if (!nodes.length) return slice;
  const blocks = nodes.some((n) => n.isBlock), inlines = nodes.some((n) => n.isInline);
  if (!(blocks && inlines)) return new slice.constructor(Fragment.from(nodes), blocks ? 0 : slice.openStart, blocks ? 0 : slice.openEnd);
  const out = []; let run = [];
  const flush = () => { if (run.length && run.some((n) => n.type.name !== 'hard_break')) out.push(schema.nodes.paragraph.create(null, run)); run = []; };
  for (const n of nodes) { if (n.isInline) run.push(n); else { flush(); out.push(n); } }
  flush();
  return new slice.constructor(Fragment.from(out), 0, 0);
}

/* A slice as a document (what is pasted into an empty item body) */
export function sliceToDoc(slice) {
  let content = slice.content;
  // inline-only slice (pasted inside a sentence) → wrap in a paragraph for standalone output
  if (content.firstChild && content.firstChild.isInline) content = Fragment.from(schema.nodes.paragraph.create(null, content));
  return schema.nodes.doc.createAndFill(null, content) || schema.nodes.doc.create(null, schema.nodes.paragraph.create());
}

/* ------------------------------------------------------------------
   QTI serializer for this subset (ADR 0016: lang only; strong/em)
   ------------------------------------------------------------------ */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function attrs(o) { return Object.entries(o).filter(([k]) => k !== 'data-paste-note').map(([k, v]) => ` ${k}="${esc(v)}"`).join(''); }
function inline(frag) {
  let out = '';
  frag.forEach((n) => {
    let s;
    if (n.isText) s = esc(n.text);
    else if (n.type.name === 'hard_break') s = '<br/>';
    else if (n.type.name === 'image') s = `<img${attrs({ src: n.attrs.src && !n.attrs.missingData ? n.attrs.src : 'media/pasted-image.png', alt: n.attrs.alt, ...(n.attrs.width ? { width: n.attrs.width } : {}), ...(n.attrs.needsDescription ? { 'data-qte-needs-description': 'true' } : {}) })}/>`;
    for (const m of [...n.marks].reverse()) {
      const spec = { strong: ['strong', {}], em: ['em', {}], underline: ['span', { class: 'qti-underline' }], sup: ['sup', {}], sub: ['sub', {}], code: ['code', {}], link: ['a', { href: m.attrs.href }], lang: ['span', { lang: m.attrs.lang }] }[m.type.name];
      s = `<${spec[0]}${attrs(spec[1])}>${s}</${spec[0]}>`;
    }
    out += s;
  });
  return out;
}
function block(n, ind) {
  const pad = '  '.repeat(ind);
  const a = n.attrs && 'lang' in n.attrs ? commonOut(n) : {};
  switch (n.type.name) {
    case 'paragraph': return `${pad}<p${attrs(a)}>${inline(n.content)}</p>`;
    case 'heading': return `${pad}<h${n.attrs.level}${attrs(a)}>${inline(n.content)}</h${n.attrs.level}>`;
    case 'code_block': return `${pad}<pre${attrs(a)}>${esc(n.textContent)}</pre>`;
    case 'horizontal_rule': return `${pad}<hr/>`;
    case 'blockquote': return `${pad}<blockquote${attrs(a)}>\n${children(n, ind + 1)}\n${pad}</blockquote>`;
    case 'bullet_list': case 'ordered_list': { const t = n.type.name === 'bullet_list' ? 'ul' : 'ol'; return `${pad}<${t}${attrs(a)}>\n${children(n, ind + 1)}\n${pad}</${t}>`; }
    case 'list_item': case 'table_cell': case 'table_header': {
      const t = n.type.name === 'list_item' ? 'li' : n.type.name === 'table_cell' ? 'td' : 'th';
      const ca = n.type.name === 'list_item' ? a : { ...cellOut(n), ...(n.attrs.scope ? { scope: n.attrs.scope } : {}) };
      // one plain paragraph → inline content directly (cleaner, same meaning)
      if (n.childCount === 1 && n.firstChild.type.name === 'paragraph' && !Object.keys(commonOut(n.firstChild)).filter((k) => k !== 'data-paste-note').length) return `${pad}<${t}${attrs(ca)}>${inline(n.firstChild.content)}</${t}>`;
      return `${pad}<${t}${attrs(ca)}>\n${children(n, ind + 1)}\n${pad}</${t}>`;
    }
    case 'table': {
      const rows = []; n.forEach((r) => rows.push(r));
      const isHead = (r) => { let all = true; r.forEach((c) => { if (c.type.name !== 'table_header') all = false; }); return all; };
      let head = [];
      while (rows.length > 1 && isHead(rows[0])) head.push(rows.shift());
      const row = (r, i) => `${'  '.repeat(i)}<tr>\n${children(r, i + 1)}\n${'  '.repeat(i)}</tr>`;
      return `${pad}<table${attrs(a)}>\n` + (head.length ? `${pad}  <thead>\n${head.map((r) => row(r, ind + 2)).join('\n')}\n${pad}  </thead>\n` : '') + `${pad}  <tbody>\n${rows.map((r) => row(r, ind + 2)).join('\n')}\n${pad}  </tbody>\n${pad}</table>`;
    }
    default: throw new Error('no serializer for ' + n.type.name);
  }
}
function children(n, ind) { const out = []; n.forEach((c) => out.push(block(c, ind))); return out.join('\n'); }
export function toQtiItem(doc, { identifier = 'pasted', title = 'Pasted', lang = 'en' } = {}) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${esc(identifier)}" title="${esc(title)}" time-dependent="false" xml:lang="${esc(lang)}">\n  <qti-item-body>\n${children(doc, 2)}\n  </qti-item-body>\n</qti-assessment-item>\n`;
}

/* For the prototype: slice → DOM fragment for the contenteditable page */
export function sliceToDOM(slice, document) { return DOMSerializer.fromSchema(schema).serializeFragment(slice.content, { document }); }
export { Fragment };
