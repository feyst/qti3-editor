import { DOMParser as PMDOMParser, Fragment, type Node as PMNode, Slice } from '@tiptap/pm/model';
import { schema } from './schema';

/**
 * Paste pipeline (vlak.md section 7, ADR 0019 point 4): clipboard HTML -> pre-pass on the DOM ->
 * `DOMParser` of the schema (so invalid nesting cannot arise) -> normalisation -> report.
 * Never asks beforehand; always reports afterwards. Pure: no editor view, no state.
 */

export type PasteSource = 'Word' | 'Google Docs' | 'web page' | 'plain text';

/** Ids of what a paste kept, changed or removed. The UI turns them into texts (PASTE_KEYS). */
export type ChangedId = 'bold' | 'italic' | 'underline' | 'raisedLowered' | 'headings' | 'wordList';
export type RemovedId =
  | 'strike'
  | 'highlight'
  | 'colours'
  | 'fonts'
  | 'oldFontTags'
  | 'drawings'
  | 'formFields'
  | 'localLinks';
export type KeptId = 'tables' | `language:${string}` | 'textOnly';

export interface PasteReport {
  source: PasteSource;
  kept: Partial<Record<KeptId, number>>;
  changed: Partial<Record<ChangedId, number>>;
  removed: Partial<Record<RemovedId, number>>;
  /** Pictures without a usable description (alt is never invented). */
  needDescription: number;
  /** Pictures whose data could not be copied (file:, blob:, cid: sources). */
  missingData: number;
  /** Paragraphs that got a paste note (strike-through was removed there). */
  notes: number;
  counts: { paragraphs: number; lists: number; listItems: number; tables: number };
}

export interface ParseClipboardOptions {
  /** Language of the item; `lang` equal to it is dropped, another one is kept. Default `en`. */
  itemLang?: string;
  /** `window.DOMParser` of the browser or jsdom. */
  DOMParserImpl?: typeof DOMParser;
}

/** Text of the note on a paragraph where strike-through was removed. */
export const STRIKE_NOTE =
  'Strike-through was removed here. Check that the sentence still says what you mean.';

/** Placeholder `src` for a picture whose data could not be copied. */
export const MISSING_IMAGE_SRC = 'media/pasted-image.png';

const orZero = (value?: number): number => value ?? 0;

function nodeOf(name: string) {
  const type = schema.nodes[name];
  if (!type) throw new Error(`Schema has no node "${name}"`);
  return type;
}

const emptyReport = (source: PasteSource): PasteReport => ({
  source,
  kept: {},
  changed: {},
  removed: {},
  needDescription: 0,
  missingData: 0,
  notes: 0,
  counts: { paragraphs: 0, lists: 0, listItems: 0, tables: 0 },
});

function bump<K extends string>(bucket: Partial<Record<K, number>>, key: K, n = 1): void {
  bucket[key] = (bucket[key] ?? 0) + n;
}

function unwrap(el: Element): void {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) parent.insertBefore(el.firstChild, el);
  parent.removeChild(el);
}

const all = (root: ParentNode, selector: string): Element[] => [...root.querySelectorAll(selector)];

/** Word marks list items with a number or letter; remember that before the marker spans go. */
export function markWordListTypes(doc: Document): void {
  for (const p of all(doc.body, 'p')) {
    if (!/mso-list:\s*l\d+/i.test(p.getAttribute('style') ?? '')) continue;
    const ignored = p.querySelector('[style*="mso-list:Ignore"], [style*="mso-list: Ignore"]');
    const marker = ignored ? ignored.textContent.replaceAll('\u00a0', ' ').trim() : '';
    p.setAttribute('data-qte-marker', /^([0-9]+|[a-z]|[ivxlc]+)[.)]$/i.test(marker) ? 'ol' : 'ul');
  }
}

/**
 * Pre-pass on the clipboard DOM, before the parse rules: what a parse rule cannot see. It never
 * touches text, only wrappers, and counts what it changed or removed.
 */
export function prepass(doc: Document, options: ParseClipboardOptions = {}): PasteReport {
  const itemLang = (options.itemLang ?? 'en').toLowerCase();
  const body = doc.body;
  const report = emptyReport('web page');
  const html = body.innerHTML;
  if (html.includes('docs-internal-guid')) report.source = 'Google Docs';
  else if (
    /urn:schemas-microsoft-com:office|class="?Mso|mso-/i.test(doc.documentElement.outerHTML)
  ) {
    report.source = 'Word';
  } else if (!/<[a-z]/i.test(html)) report.source = 'plain text';

  // 1. Google Docs wrapper (<b style="font-weight:normal" id="docs-internal-guid-...">): unwrap
  for (const w of all(body, '[id^="docs-internal-guid"]')) unwrap(w);
  for (const e of all(body, '[dir="ltr"]')) e.removeAttribute('dir');

  // 2. Word list markers; consecutive <p style="mso-list:lN levelM"> become ul/ol with nesting
  for (const e of all(body, '[style*="mso-list:Ignore"], [style*="mso-list: Ignore"]')) e.remove();
  const paras = all(body, 'p').filter((p) =>
    /mso-list:\s*l\d+\s+level\d+/i.test(p.getAttribute('style') ?? ''),
  );
  const done = new Set<Element>();
  for (const p of paras) {
    if (done.has(p)) continue;
    const run: Element[] = [p];
    let next = p.nextElementSibling;
    while (next && paras.includes(next)) {
      run.push(next);
      next = next.nextElementSibling;
    }
    run.forEach((x) => done.add(x));
    interface Level {
      level: number;
      el: Element | null;
    }
    const root: Level = { level: 0, el: null };
    const stack: Level[] = [root];
    for (const item of run) {
      const level = Number(/level(\d+)/i.exec(item.getAttribute('style') ?? '')?.[1] ?? '1');
      const ordered = item.getAttribute('data-qte-marker') === 'ol';
      while (stack.length > 1 && (stack[stack.length - 1]?.level ?? 0) > level) stack.pop();
      let list = stack[stack.length - 1] ?? root;
      if (list.level < level) {
        const el = doc.createElement(ordered ? 'ol' : 'ul');
        if (list === root) {
          item.before(el);
          root.el = root.el ?? el;
        } else {
          const lastLi = list.el?.lastElementChild;
          (lastLi ?? list.el)?.appendChild(el);
        }
        list = { level, el };
        stack.push(list);
      }
      const li = doc.createElement('li');
      const paragraph = doc.createElement('p');
      while (item.firstChild) paragraph.appendChild(item.firstChild);
      li.appendChild(paragraph);
      list.el?.appendChild(li);
      item.remove();
    }
    bump(report.changed, 'wordList');
  }

  // 3. What QTI has no element for: keep the text, drop the formatting, count it
  for (const s of all(body, 's, strike, del, [style*="line-through"]')) {
    const block = s.closest('p, li, td, th, h1, h2, h3, h4, h5, h6');
    if (block) {
      block.setAttribute('data-paste-note', STRIKE_NOTE);
      report.notes += 1;
    }
    bump(report.removed, 'strike');
    if (/^(s|strike|del)$/i.test(s.tagName)) unwrap(s);
    else if (s instanceof HTMLElement)
      s.style.textDecoration = s.style.textDecoration.replace('line-through', '');
  }
  for (const m of all(body, 'mark')) {
    bump(report.removed, 'highlight');
    unwrap(m);
  }
  let colours = 0;
  let fonts = 0;
  let highlights = 0;
  for (const e of all(body, '[style]')) {
    const st = e.getAttribute('style') ?? '';
    if (/(^|;)\s*color\s*:\s*(?!#000000|black|rgb\(0,\s*0,\s*0\)|windowtext|inherit)/i.test(st))
      colours += 1;
    if (
      /background(-color)?\s*:\s*(?!transparent|white|#fff\b|#ffffff)/i.test(st) ||
      /mso-highlight/i.test(st)
    )
      highlights += 1;
    if (/font-family|font-size|mso-bidi-font/i.test(st)) fonts += 1;
  }
  if (colours) bump(report.removed, 'colours', colours);
  if (highlights) bump(report.removed, 'highlight', highlights);
  if (fonts) bump(report.removed, 'fonts', fonts);
  const count = (selector: string, bucket: 'removed' | 'changed', id: RemovedId | ChangedId) => {
    const n = body.querySelectorAll(selector).length;
    if (!n) return;
    if (bucket === 'removed') bump(report.removed, id as RemovedId, n);
    else bump(report.changed, id as ChangedId, n);
  };
  count('font', 'removed', 'oldFontTags');
  count('svg, canvas, iframe, object, embed', 'removed', 'drawings');
  count('input, select, textarea, button', 'removed', 'formFields');
  count('u, ins, [style*="underline"]', 'changed', 'underline');
  count(
    'b:not([id^="docs-internal-guid"]), [style*="font-weight:700"], [style*="font-weight: 700"]',
    'changed',
    'bold',
  );
  count('i, [style*="font-style:italic"], [style*="font-style: italic"]', 'changed', 'italic');
  count(
    '[style*="vertical-align:super"], [style*="vertical-align: super"], [style*="vertical-align:sub"], [style*="vertical-align: sub"]',
    'changed',
    'raisedLowered',
  );
  for (const e of all(body, 'svg, canvas, iframe, object, embed, input, select, textarea, button'))
    e.remove();
  if (body.querySelector('h1, h2, h3, h4, h5, h6')) bump(report.changed, 'headings');

  // 4. Language: keep a `lang` that differs from the item, drop one equal to it (Word marks every run)
  for (const e of all(body, '[lang]')) {
    const lang = (e.getAttribute('lang') ?? '').toLowerCase();
    if (lang.split('-')[0] === itemLang.split('-')[0]) e.removeAttribute('lang');
    else {
      e.setAttribute('lang', lang);
      bump(report.kept, `language:${lang}`);
    }
  }
  // xml:lang from outside becomes lang (ADR 0016: write lang only)
  for (const e of all(body, '[xml\\:lang]')) {
    if (!e.hasAttribute('lang'))
      e.setAttribute('lang', (e.getAttribute('xml:lang') ?? '').toLowerCase());
    e.removeAttribute('xml:lang');
  }

  // 5. Word tables: cells of a header row become th scope=col
  for (const t of all(body, 'table')) {
    const head = t.querySelector('thead tr');
    if (head) {
      for (const c of [...head.children]) {
        if (c.tagName !== 'TD') continue;
        const th = doc.createElement('th');
        th.setAttribute('scope', 'col');
        while (c.firstChild) th.appendChild(c.firstChild);
        c.replaceWith(th);
      }
    }
    for (const th of all(t, 'th'))
      if (!th.getAttribute('scope') && th.closest('thead')) th.setAttribute('scope', 'col');
    bump(report.kept, 'tables');
  }

  // 6. Links that cannot work in an item (file:, Word bookmarks) lose the link, keep the text
  for (const a of all(body, 'a[href]')) {
    if (!/^(https?:|mailto:)/i.test(a.getAttribute('href') ?? '')) {
      bump(report.removed, 'localLinks');
      unwrap(a);
    }
  }
  // a player underlines links already: underline styling inside a link is not "underline"
  for (const e of all(body, 'a [style*="underline"], a[style*="underline"]')) {
    if (e instanceof HTMLElement) {
      e.style.textDecoration = 'none';
      e.style.textDecorationLine = 'none';
    }
  }
  for (const u of all(body, 'a u')) unwrap(u);
  return report;
}

// ---------------------------------------------------------------------------------------------

const isBlankNode = (n: PMNode): boolean => {
  let images = 0;
  n.descendants((c) => {
    if (c.type.name === 'image') images += 1;
  });
  return images === 0 && !n.textContent.replaceAll(/[\s\u00a0]/g, '');
};

/**
 * The item body holds only blocks. A slice that mixes blocks and loose inline content (Google
 * Docs puts <br> between blocks) gets its inline runs wrapped in paragraphs; runs of only line
 * breaks are dropped, and so are empty Word spacing paragraphs. A purely inline slice stays inline.
 */
function normalizeTop(slice: Slice): Slice {
  const nodes: PMNode[] = [];
  slice.content.forEach((n) => {
    if (!(n.type.name === 'paragraph' && isBlankNode(n))) nodes.push(n);
  });
  if (!nodes.length) return slice;
  const hasBlocks = nodes.some((n) => n.isBlock);
  const hasInlines = nodes.some((n) => n.isInline);
  if (!(hasBlocks && hasInlines)) {
    return new Slice(
      Fragment.from(nodes),
      hasBlocks ? 0 : slice.openStart,
      hasBlocks ? 0 : slice.openEnd,
    );
  }
  const out: PMNode[] = [];
  let run: PMNode[] = [];
  const flush = () => {
    if (run.some((n) => n.type.name !== 'hard_break'))
      out.push(nodeOf('paragraph').create(null, run));
    run = [];
  };
  for (const n of nodes) {
    if (n.isInline) run.push(n);
    else {
      flush();
      out.push(n);
    }
  }
  flush();
  return new Slice(Fragment.from(out), 0, 0);
}

const WRAPPING_CELLS = new Set([
  'list_item',
  'table_cell',
  'table_header',
  'definition_description',
]);

function hasNoAttributes(n: PMNode): boolean {
  const a = n.attrs;
  return (
    (a['classes'] as string[]).length === 0 &&
    a['id'] === null &&
    a['lang'] === null &&
    a['dir'] === null &&
    a['pasteNote'] === null &&
    Object.keys(a['extra'] as object).length === 0 &&
    Object.keys(a['aria'] as object).length === 0 &&
    Object.keys(a['data'] as object).length === 0
  );
}

/**
 * - A list item or cell with one plain paragraph is written without the <p> (same meaning).
 * - A picture whose data could not be copied gets a placeholder `src`.
 */
function tidy(content: Fragment): Fragment {
  const nodes: PMNode[] = [];
  content.forEach((node) => {
    let next = node;
    if (node.type.name === 'image' && node.attrs['missingData'] === true) {
      next = node.type.create({ ...node.attrs, src: MISSING_IMAGE_SRC }, null, node.marks);
    } else if (node.content.size > 0) {
      let inner = tidy(node.content);
      if (WRAPPING_CELLS.has(node.type.name) && inner.childCount === 1) {
        const only = inner.firstChild;
        if (only?.type.name === 'paragraph' && hasNoAttributes(only)) {
          inner = Fragment.from(
            only.type.create({ ...only.attrs, implicit: true }, only.content, only.marks),
          );
        }
      }
      next = node.copy(inner);
    }
    nodes.push(next);
  });
  return Fragment.fromArray(nodes);
}

export interface ParsedClipboard {
  slice: Slice;
  report: PasteReport;
}

/** Clipboard HTML (or plain text when there is no HTML) as a slice and a report. */
export function parseClipboard(
  html: string,
  text: string,
  options: ParseClipboardOptions = {},
): ParsedClipboard {
  const Parser = options.DOMParserImpl ?? globalThis.DOMParser;
  let doc: Document;
  let report: PasteReport;
  if (html && /<[a-z!]/i.test(html)) {
    doc = new Parser().parseFromString(html, 'text/html');
    markWordListTypes(doc);
    report = prepass(doc, options);
  } else {
    doc = new Parser().parseFromString('<body></body>', 'text/html');
    for (const para of text.split(/\r?\n\s*\r?\n/)) {
      if (!para.trim()) continue;
      const p = doc.createElement('p');
      p.textContent = para.replaceAll(/\s*\r?\n\s*/g, ' ');
      doc.body.appendChild(p);
    }
    report = emptyReport('plain text');
    report.kept['textOnly'] = 1;
  }
  const parsed = PMDOMParser.fromSchema(schema).parseSlice(doc.body, { preserveWhitespace: false });
  const normalized = normalizeTop(parsed);
  const slice = new Slice(tidy(normalized.content), normalized.openStart, normalized.openEnd);
  slice.content.descendants((n) => {
    switch (n.type.name) {
      case 'paragraph':
        report.counts.paragraphs += 1;
        break;
      case 'bullet_list':
      case 'ordered_list':
        report.counts.lists += 1;
        break;
      case 'list_item':
        report.counts.listItems += 1;
        break;
      case 'table':
        report.counts.tables += 1;
        break;
      case 'image':
        if (n.attrs['needsDescription'] === true) report.needDescription += 1;
        if (n.attrs['missingData'] === true) report.missingData += 1;
        break;
    }
  });
  return { slice, report };
}

/** "Keep text only" (Ctrl+Shift+V): the plain text of the clipboard, one paragraph per block. */
export function keepTextOnly(text: string, options: ParseClipboardOptions = {}): ParsedClipboard {
  return parseClipboard('', text, options);
}

/** A slice as a document, for what is pasted into an empty item body. */
export function sliceToDoc(slice: Slice): PMNode {
  let content = slice.content;
  if (content.firstChild?.isInline)
    content = Fragment.from(nodeOf('paragraph').create(null, content));
  return (
    nodeOf('doc').createAndFill(null, content) ??
    nodeOf('doc').create(null, nodeOf('paragraph').create())
  );
}

// ---------------------------------------------------------------------------------------------
// Report texts as i18n keys (the UI translates; English source texts are in `PASTE_TEXTS_EN`)
// ---------------------------------------------------------------------------------------------

export const PASTE_KEYS = {
  sourceWord: 'editor.paste.source.word',
  sourceGoogleDocs: 'editor.paste.source.googleDocs',
  headline: 'editor.paste.headline',
  headlineWebPage: 'editor.paste.headline.webPage',
  headlinePlainText: 'editor.paste.headline.plainText',
  paragraphs: 'editor.paste.part.paragraphs',
  lists: 'editor.paste.part.lists',
  listItems: 'editor.paste.part.listItems',
  tables: 'editor.paste.part.tables',
  changedTotal: 'editor.paste.changedTotal',
  removedTotal: 'editor.paste.removedTotal',
  needDescription: 'editor.paste.needDescription',
  missingData: 'editor.paste.missingData',
  notes: 'editor.paste.notes',
  keptTables: 'editor.paste.kept.tables',
  keptLanguage: 'editor.paste.kept.language',
  keptTextOnly: 'editor.paste.kept.textOnly',
  changedBold: 'editor.paste.changed.bold',
  changedItalic: 'editor.paste.changed.italic',
  changedUnderline: 'editor.paste.changed.underline',
  changedRaisedLowered: 'editor.paste.changed.raisedLowered',
  changedHeadings: 'editor.paste.changed.headings',
  changedWordList: 'editor.paste.changed.wordList',
  removedStrike: 'editor.paste.removed.strike',
  removedHighlight: 'editor.paste.removed.highlight',
  removedColours: 'editor.paste.removed.colours',
  removedFonts: 'editor.paste.removed.fonts',
  removedOldFontTags: 'editor.paste.removed.oldFontTags',
  removedDrawings: 'editor.paste.removed.drawings',
  removedFormFields: 'editor.paste.removed.formFields',
  removedLocalLinks: 'editor.paste.removed.localLinks',
} as const;

/** English source texts of {@link PASTE_KEYS}; `{{x}}` are parameters, `_one`/`_other` plural forms. */
export const PASTE_TEXTS_EN: Record<string, string> = {
  'editor.paste.source.word': 'Word',
  'editor.paste.source.googleDocs': 'Google Docs',
  'editor.paste.headline.webPage': 'Pasted from a web page.',
  'editor.paste.headline.plainText': 'Pasted from plain text.',
  'editor.paste.headline': 'Pasted from {{source}}.',
  // Only what is there is named: no "0 lists (0 items), 0 tables".
  'editor.paste.part.paragraphs_one': '{{count}} paragraph.',
  'editor.paste.part.paragraphs_other': '{{count}} paragraphs.',
  'editor.paste.part.lists_one': '{{count}} list.',
  'editor.paste.part.lists_other': '{{count}} lists.',
  'editor.paste.part.listItems_one': '{{count}} list item.',
  'editor.paste.part.listItems_other': '{{count}} list items.',
  'editor.paste.part.tables_one': '{{count}} table.',
  'editor.paste.part.tables_other': '{{count}} tables.',
  'editor.paste.changedTotal': 'Changed {{count}}',
  'editor.paste.removedTotal': 'Removed {{count}}',
  'editor.paste.needDescription_one': '{{count}} picture needs a description',
  'editor.paste.needDescription_other': '{{count}} pictures need a description',
  'editor.paste.missingData_one': '{{count}} picture could not be copied',
  'editor.paste.missingData_other': '{{count}} pictures could not be copied',
  'editor.paste.notes_one': '{{count}} note on a paragraph',
  'editor.paste.notes_other': '{{count}} notes on paragraphs',
  'editor.paste.kept.tables': 'Kept: tables',
  'editor.paste.kept.language': 'Kept: language {{language}}',
  'editor.paste.kept.textOnly': 'Kept: text only',
  'editor.paste.changed.bold': 'Changed: bold → strong',
  'editor.paste.changed.italic': 'Changed: italic → em',
  'editor.paste.changed.underline': 'Changed: underline → Underline style',
  'editor.paste.changed.raisedLowered': 'Changed: raised/lowered text',
  'editor.paste.changed.headings': 'Changed: headings → Heading 1–3',
  'editor.paste.changed.wordList': 'Changed: Word list → list',
  'editor.paste.removed.strike': 'Removed: strike-through (text kept)',
  'editor.paste.removed.highlight': 'Removed: highlight',
  'editor.paste.removed.colours': 'Removed: colours',
  'editor.paste.removed.fonts': 'Removed: fonts and sizes',
  'editor.paste.removed.oldFontTags': 'Removed: old font tags',
  'editor.paste.removed.drawings': 'Removed: drawings and embedded content',
  'editor.paste.removed.formFields': 'Removed: form fields',
  'editor.paste.removed.localLinks': 'Removed: links to local files or bookmarks',
};

export interface SummaryLine {
  key: string;
  params: Record<string, string | number>;
}
export interface DetailLine extends SummaryLine {
  group: 'kept' | 'changed' | 'removed';
  /** How many times it happened. */
  count: number;
}
export interface PasteSummary {
  /** The headline, then the extra sentences (changed, removed, pictures, notes). */
  lines: SummaryLine[];
  /** The "Details" list: Kept, Changed and Removed with counts. */
  details: DetailLine[];
}

/** Word and Google Docs are names and are filled in; the other sources have a sentence each. */
const HEADLINE: Record<PasteSource, SummaryLine> = {
  Word: { key: PASTE_KEYS.headline, params: { source: PASTE_KEYS.sourceWord } },
  'Google Docs': { key: PASTE_KEYS.headline, params: { source: PASTE_KEYS.sourceGoogleDocs } },
  'web page': { key: PASTE_KEYS.headlineWebPage, params: {} },
  'plain text': { key: PASTE_KEYS.headlinePlainText, params: {} },
};
const CHANGED_KEY: Record<ChangedId, string> = {
  bold: PASTE_KEYS.changedBold,
  italic: PASTE_KEYS.changedItalic,
  underline: PASTE_KEYS.changedUnderline,
  raisedLowered: PASTE_KEYS.changedRaisedLowered,
  headings: PASTE_KEYS.changedHeadings,
  wordList: PASTE_KEYS.changedWordList,
};
const REMOVED_KEY: Record<RemovedId, string> = {
  strike: PASTE_KEYS.removedStrike,
  highlight: PASTE_KEYS.removedHighlight,
  colours: PASTE_KEYS.removedColours,
  fonts: PASTE_KEYS.removedFonts,
  oldFontTags: PASTE_KEYS.removedOldFontTags,
  drawings: PASTE_KEYS.removedDrawings,
  formFields: PASTE_KEYS.removedFormFields,
  localLinks: PASTE_KEYS.removedLocalLinks,
};

const sum = (o: Partial<Record<string, number>>) =>
  Object.values(o).reduce<number>((a, b) => a + (b ?? 0), 0);

/**
 * The report as i18n keys with parameters. Plural keys get `count`; the UI picks `_one`/`_other`.
 * A `source` parameter of the headline is itself a key (translate it, then fill it in).
 */
export function pasteReportSummary(report: PasteReport): PasteSummary {
  const lines: SummaryLine[] = [HEADLINE[report.source]];
  for (const [part, key] of [
    ['paragraphs', PASTE_KEYS.paragraphs],
    ['lists', PASTE_KEYS.lists],
    ['listItems', PASTE_KEYS.listItems],
    ['tables', PASTE_KEYS.tables],
  ] as const)
    if (report.counts[part] > 0) lines.push({ key, params: { count: report.counts[part] } });
  const changed = sum(report.changed);
  const removed = sum(report.removed);
  if (changed) lines.push({ key: PASTE_KEYS.changedTotal, params: { count: changed } });
  if (removed) lines.push({ key: PASTE_KEYS.removedTotal, params: { count: removed } });
  if (report.needDescription)
    lines.push({ key: PASTE_KEYS.needDescription, params: { count: report.needDescription } });
  if (report.missingData)
    lines.push({ key: PASTE_KEYS.missingData, params: { count: report.missingData } });
  if (report.notes) lines.push({ key: PASTE_KEYS.notes, params: { count: report.notes } });

  const details: DetailLine[] = [];
  for (const [id, raw] of Object.entries(report.kept)) {
    const count = orZero(raw);
    if (id === 'tables')
      details.push({ group: 'kept', key: PASTE_KEYS.keptTables, params: {}, count });
    else if (id === 'textOnly')
      details.push({ group: 'kept', key: PASTE_KEYS.keptTextOnly, params: {}, count });
    else
      details.push({
        group: 'kept',
        key: PASTE_KEYS.keptLanguage,
        params: { language: id.slice('language:'.length) },
        count,
      });
  }
  for (const [id, raw] of Object.entries(report.changed)) {
    const count = orZero(raw);
    details.push({ group: 'changed', key: CHANGED_KEY[id as ChangedId], params: {}, count });
  }
  for (const [id, raw] of Object.entries(report.removed)) {
    const count = orZero(raw);
    details.push({ group: 'removed', key: REMOVED_KEY[id as RemovedId], params: {}, count });
  }
  return { lines, details };
}
