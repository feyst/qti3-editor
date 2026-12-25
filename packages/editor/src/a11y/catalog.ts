import {
  getItemParts,
  type ItemDocument,
  type XmlElement,
  type XmlNode,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import { insertInItemOrder } from '../view/itemChildren';
import { qel, textNode } from '../scoring/xmlUtil';

/**
 * The catalog of an item (ADR 0043, spec-brief section 1; `info` 5.26 to 5.29, 5.63, 7.15).
 * One `qti-catalog` per piece of content: a glossary word (`glossary-<word>`, every place the
 * word appears points at it) or a block (`alt-p<n>`). Pure functions on the item tree; the
 * dialogs, the menu and Properties only call these. Everything the functions do not interpret
 * (unknown attributes, `data-*` on entries, rich HTML in a card) is kept.
 *
 * Spoken text (card `spoken`) for a formula or picture goes through {@link setSpokenCard} and
 * {@link spokenCardOf}: the speech and check parts use those two.
 */

export type SupportGroup = 'watch' | 'read' | 'words' | 'other';
export type SupportKind = 'file' | 'text';

export interface SupportInfo {
  id: string;
  group: SupportGroup;
  /** `file`: the card normally holds a file (`qti-file-href`); `text`: `qti-html-content`. */
  kind: SupportKind;
  /** Media family a file of this support has (mime type prefix). */
  mime?: 'video' | 'audio' | 'image';
}

/** The 15 fixed supports (`impl` appendix A, `info` 5.26.1) in the order of the groups of the design. */
export const SUPPORTS: readonly SupportInfo[] = [
  { id: 'sign-language', group: 'watch', kind: 'file', mime: 'video' },
  { id: 'audio-description', group: 'watch', kind: 'file', mime: 'audio' },
  { id: 'transcript', group: 'watch', kind: 'text' },
  { id: 'simplified-language-portions', group: 'read', kind: 'text' },
  { id: 'additional-directions', group: 'read', kind: 'text' },
  { id: 'keyboard-directions', group: 'read', kind: 'text' },
  { id: 'linguistic-guidance', group: 'read', kind: 'text' },
  { id: 'long-description', group: 'read', kind: 'text' },
  { id: 'spoken', group: 'read', kind: 'text' },
  { id: 'glossary-on-screen', group: 'words', kind: 'text' },
  { id: 'keyword-translation', group: 'words', kind: 'text' },
  { id: 'braille', group: 'other', kind: 'text' },
  { id: 'tactile', group: 'other', kind: 'text' },
  { id: 'high-contrast', group: 'other', kind: 'file', mime: 'image' },
  { id: 'simplified-graphics', group: 'other', kind: 'file', mime: 'image' },
];

export const SUPPORT_GROUPS: readonly SupportGroup[] = ['watch', 'read', 'words', 'other'];

/** `ext:` followed by letters, digits, `_`, `.` or `-` (`SupportExtStringDType`). */
const EXT_SUPPORT = /^ext:[a-zA-Z0-9_.-]+$/;

export const isExtSupport = (support: string): boolean => EXT_SUPPORT.test(support);
export const isKnownSupport = (support: string): boolean =>
  SUPPORTS.some((s) => s.id === support) || isExtSupport(support);

/** Info of a support; an own support (`ext:name`) is a text card in the group `other`. */
export function supportInfo(support: string): SupportInfo {
  return SUPPORTS.find((s) => s.id === support) ?? { id: support, group: 'other', kind: 'text' };
}

/** `Own support` name made valid: lower case, letters and digits joined by `-`. */
export function extSupportName(raw: string): string {
  const slug = raw
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug === '' ? '' : `ext:${slug}`;
}

// ---- reading -----------------------------------------------------------------------------------

export interface FileRef {
  href: string;
  mimeType: string;
}

export interface EntryData {
  lang: string;
  isDefault: boolean;
  /** Plain text of `qti-html-content` (all text, also of rich content). */
  text: string;
  /** The content holds elements (HTML or MathML): the text is shown, the content is kept. */
  rich: boolean;
  files: FileRef[];
  /** `data-reading-type` of the entry: `computer-read-aloud`, `screen-reader`, or `''` (both readers, impl§5.2.7.6). */
  readingType: string;
  /** `data-*` attributes of `qti-card-entry` (info§5.27.3). */
  data: Record<string, string>;
  /** `data-*` attributes of its `qti-html-content` (info§5.63.2). */
  contentData: Record<string, string>;
  /** `xml:lang` of its `qti-html-content` (info§5.63.1), else ''. */
  contentLang: string;
}

export interface CardData {
  support: string;
  lang: string;
  text: string;
  rich: boolean;
  files: FileRef[];
  /** `data-*` attributes of the card's own `qti-html-content`. */
  contentData: Record<string, string>;
  /** `xml:lang` of the card's own `qti-html-content`, else ''. */
  contentLang: string;
  entries: EntryData[];
}

export interface CatalogData {
  id: string;
  cards: CardData[];
}

const elementsOf = (el: XmlElement, name?: string): XmlElement[] =>
  el.children.filter(
    (c): c is XmlElement => c.kind === 'element' && (name === undefined || c.name === name),
  );

function plainText(nodes: readonly XmlNode[]): string {
  let out = '';
  for (const n of nodes) {
    if (n.kind === 'text') out += n.value;
    else if (n.kind === 'element') out += plainText(n.children);
  }
  return out;
}

const hasElements = (nodes: readonly XmlNode[]): boolean => nodes.some((n) => n.kind === 'element');

function contentOf(el: XmlElement): { text: string; rich: boolean; files: FileRef[] } {
  const html = elementsOf(el, 'qti-html-content')[0];
  return {
    text: html ? plainText(html.children).replace(/\s+/g, ' ').trim() : '',
    rich: html ? hasElements(html.children) : false,
    files: elementsOf(el, 'qti-file-href').map((f) => ({
      href: plainText(f.children).trim(),
      mimeType: f.attributes['mime-type'] ?? '',
    })),
  };
}

function dataOf(el: XmlElement): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(el.attributes))
    if (v !== undefined && k.startsWith('data-')) out[k] = v;
  return out;
}

const contentDataOf = (el: XmlElement): Record<string, string> => {
  const html = elementsOf(el, 'qti-html-content')[0];
  return html ? dataOf(html) : {};
};

const contentLangOf = (el: XmlElement): string =>
  elementsOf(el, 'qti-html-content')[0]?.attributes['xml:lang'] ?? '';

export function cardData(card: XmlElement): CardData {
  return {
    support: card.attributes['support'] ?? '',
    lang: card.attributes['xml:lang'] ?? '',
    ...contentOf(card),
    contentData: contentDataOf(card),
    contentLang: contentLangOf(card),
    entries: elementsOf(card, 'qti-card-entry').map((e) => ({
      lang: e.attributes['xml:lang'] ?? '',
      isDefault: parseXsBoolean(e.attributes['default']) === true,
      readingType: e.attributes['data-reading-type'] ?? '',
      ...contentOf(e),
      data: dataOf(e),
      contentData: contentDataOf(e),
      contentLang: contentLangOf(e),
    })),
  };
}

const catalogInfoOf = (item: ItemDocument): XmlElement | undefined =>
  getItemParts(item.root).catalogInfo;

/** All catalogs of the item, in document order. */
export function readCatalogs(item: ItemDocument): CatalogData[] {
  const info = catalogInfoOf(item);
  if (!info) return [];
  return elementsOf(info, 'qti-catalog').map((c) => ({
    id: c.attributes['id'] ?? '',
    cards: elementsOf(c, 'qti-card').map(cardData),
  }));
}

export function catalogOf(item: ItemDocument, id: string | null | undefined): CatalogData | null {
  if (!id) return null;
  return readCatalogs(item).find((c) => c.id === id) ?? null;
}

export const cardOf = (catalog: CatalogData | null, support: string): CardData | null =>
  catalog?.cards.find((c) => c.support === support) ?? null;

// ---- ids ---------------------------------------------------------------------------------------

/** Every `id` attribute in the item (xs:ID values are unique per document). */
export function usedIds(item: ItemDocument): Set<string> {
  const ids = new Set<string>();
  const walk = (el: XmlElement) => {
    const id = el.attributes['id'];
    if (id !== undefined) ids.add(id);
    for (const c of el.children) if (c.kind === 'element') walk(c);
  };
  walk(item.root);
  return ids;
}

/** A readable ASCII slug of a word (`Average speed` becomes `average-speed`); `''` when none. */
export function slugOf(word: string): string {
  return word
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** The id for the glossary catalog of a word. */
export const glossaryIdBase = (word: string): string => `glossary-${slugOf(word) || 'term'}`;

/**
 * A valid and unused `id` for a new catalog: `preferred`, or `preferred-2`, `preferred-3` ... It is
 * an xs:ID (starts with a letter or `_`; letters, digits, `.`, `-`, `_`).
 */
export function uniqueCatalogId(item: ItemDocument, preferred: string): string {
  const base = /^[A-Za-z_]/.test(preferred) ? preferred : `c-${preferred}`;
  const clean = base.replace(/[^A-Za-z0-9_.-]+/g, '-');
  const used = usedIds(item);
  if (!used.has(clean)) return clean;
  for (let n = 2; ; n += 1) {
    const candidate = `${clean}-${String(n)}`;
    if (!used.has(candidate)) return candidate;
  }
}

// ---- checking an input -------------------------------------------------------------------------

export interface EntryInput {
  /** Index of the entry this one was made from (its `data-*` and rich content are kept). */
  from?: number;
  lang: string;
  isDefault: boolean;
  /** Plain text; `undefined` keeps the content the entry has. */
  text?: string;
  files?: FileRef[];
  /**
   * Who reads this entry (`data-reading-type`, impl§5.2.7.6): `computer-read-aloud` or
   * `screen-reader`; `''` is both readers (the attribute is left out). `undefined` keeps it.
   */
  readingType?: string;
  /** `data-*` of the entry; `undefined` keeps them, a list replaces them. */
  data?: Record<string, string>;
  /** `data-*` of its `qti-html-content`; `undefined` keeps them, a list replaces them. */
  contentData?: Record<string, string>;
  /**
   * `xml:lang` of its `qti-html-content` (info§5.63.1; ADR 0043 aanvulling 2 vervallen, ADR 0056
   * §1): `undefined` keeps it, `''` takes it away.
   */
  contentLang?: string;
}

export interface CardInput {
  support: string;
  lang?: string;
  /** Plain text; `undefined` keeps the content the card has (rich HTML stays as it is). */
  text?: string;
  files?: FileRef[];
  /** `data-*` of the card's own `qti-html-content`; `undefined` keeps them. */
  contentData?: Record<string, string>;
  /** `xml:lang` of the card's own `qti-html-content`; `undefined` keeps it, `''` takes it away. */
  contentLang?: string;
  /** Language versions (`qti-card-entry`); a card has `entries` or its own content, not both. */
  entries?: EntryInput[];
}

export type CardProblem =
  'support' | 'empty' | 'file' | 'mimeType' | 'noLanguage' | 'sameLanguage' | 'twoDefaults';

/** The first reason a card cannot be written (CAT-02: at most one default entry). */
export function cardProblem(card: CardInput): CardProblem | null {
  if (!isKnownSupport(card.support)) return 'support';
  if (card.entries) {
    if (card.entries.length === 0) return 'empty';
    if (card.entries.filter((e) => e.isDefault).length > 1) return 'twoDefaults';
    // An entry needs a language, unless it is the one for a reader (`data-reading-type`): the
    // entries of a card differ by language or by reader.
    const forReader = (e: EntryInput): boolean => (e.readingType ?? '') !== '';
    if (card.entries.some((e) => e.lang.trim() === '' && !forReader(e))) return 'noLanguage';
    const keys = card.entries.map((e) => `${e.lang.trim().toLowerCase()}|${e.readingType ?? ''}`);
    if (new Set(keys).size < keys.length) return 'sameLanguage';
    if (card.entries.some((e) => e.text !== undefined && e.text.trim() === '' && !e.files?.length))
      return 'empty';
    return null;
  }
  const files = card.files ?? [];
  if (files.some((f) => f.href.trim() === '')) return 'file';
  if (files.some((f) => f.mimeType.trim() === '')) return 'mimeType';
  const noText = card.text !== undefined && card.text.trim() === '';
  if (card.files !== undefined && files.length === 0 && (card.text === undefined || noText))
    return supportInfo(card.support).kind === 'file' ? 'file' : 'empty';
  if (card.files === undefined && noText) return 'empty';
  return null;
}

// ---- writing -----------------------------------------------------------------------------------

function withRoot(item: ItemDocument, root: XmlElement): ItemDocument {
  return { ...item, root: root as ItemDocument['root'] };
}

/** Where `qti-catalog-info` goes: after the body, and in an item before response processing (XSD). */
function insertCatalogInfo(root: XmlElement, info: XmlElement): XmlElement {
  const children = [...root.children];
  // In a shared text (info§4.3) and in feedback the catalog is the last element.
  if (root.name === 'qti-assessment-item') insertInItemOrder(children, info);
  else children.push(info);
  return { ...root, children };
}

function setCatalogInfo(item: ItemDocument, info: XmlElement | null): ItemDocument {
  const root = item.root;
  const current = catalogInfoOf(item);
  if (current && info) {
    return withRoot(item, {
      ...root,
      children: root.children.map((c) => (c === current ? info : c)),
    });
  }
  if (current)
    return withRoot(item, { ...root, children: root.children.filter((c) => c !== current) });
  if (!info) return item;
  return withRoot(item, insertCatalogInfo(root, info));
}

/** A `qti-html-content` with plain text (the text is escaped by the serializer). */
const htmlContent = (text: string, lang?: string): XmlElement =>
  qel('qti-html-content', lang ? { 'xml:lang': lang } : {}, [textNode(text)]);

const fileHref = (f: FileRef): XmlElement =>
  qel('qti-file-href', { 'mime-type': f.mimeType.trim() }, [textNode(f.href.trim())]);

function contentChildren(
  existing: XmlElement | undefined,
  text: string | undefined,
  files: FileRef[] | undefined,
  contentData?: Record<string, string>,
  contentLang?: string,
): XmlNode[] {
  const out: XmlNode[] = [];
  const lang = contentLang?.trim();
  // The language of the text: the given one, or what the old content had.
  const withLang = (n: XmlNode): XmlNode => {
    if (lang === undefined || n.kind !== 'element' || n.name !== 'qti-html-content') return n;
    const rest = Object.fromEntries(Object.entries(n.attributes).filter(([k]) => k !== 'xml:lang'));
    return { ...n, attributes: lang === '' ? rest : { ...rest, 'xml:lang': lang } };
  };
  const oldHtml = existing ? elementsOf(existing, 'qti-html-content')[0] : undefined;
  // `data-*` of the text: the given list, or what the old content had (a changed text keeps them).
  const dataFor = (el: XmlElement | undefined): Record<string, string> =>
    contentData ?? (el ? dataOf(el) : {});
  const withData = (el: XmlElement): XmlElement => ({
    ...el,
    attributes: {
      ...Object.fromEntries(Object.entries(el.attributes).filter(([k]) => !k.startsWith('data-'))),
      ...dataFor(oldHtml),
    },
  });
  if (text === undefined) {
    if (oldHtml) out.push(contentData ? withData(oldHtml) : oldHtml);
  } else if (text.trim() !== '') {
    // The same text as before keeps rich content (HTML, MathML) untouched.
    const unchanged =
      oldHtml &&
      hasElements(oldHtml.children) &&
      plainText(oldHtml.children).trim() === text.trim();
    out.push(
      unchanged
        ? contentData
          ? withData(oldHtml)
          : oldHtml
        : withData(htmlContent(text.trim(), oldHtml?.attributes['xml:lang'])),
    );
  }
  const html = out.map(withLang);
  if (files === undefined) {
    if (existing) html.push(...elementsOf(existing, 'qti-file-href'));
  } else html.push(...files.map(fileHref));
  return html;
}

function keepAttributes(
  existing: XmlElement | undefined,
  own: Record<string, string | undefined>,
  managed: readonly string[],
): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  if (existing)
    for (const [k, v] of Object.entries(existing.attributes))
      if (v !== undefined && !managed.includes(k)) out[k] = v;
  for (const [k, v] of Object.entries(own)) if (v !== undefined && v !== '') out[k] = v;
  return out;
}

const emptyEl = qel('x', {}, []);

function cardElement(input: CardInput, existing: XmlElement | undefined): XmlElement {
  const attrs = keepAttributes(
    existing,
    { support: input.support, 'xml:lang': input.lang?.trim() },
    ['support', 'xml:lang'],
  );
  if (input.entries) {
    const old = existing ? elementsOf(existing, 'qti-card-entry') : [];
    const entries = input.entries.map((e) => {
      const was = e.from === undefined ? undefined : old[e.from];
      return qel(
        'qti-card-entry',
        keepAttributes(
          was,
          {
            'xml:lang': e.lang.trim(),
            default: e.isDefault ? 'true' : undefined,
            ...(e.data ?? {}),
            ...(e.readingType ? { 'data-reading-type': e.readingType } : {}),
          },
          [
            'xml:lang',
            'default',
            ...(e.data ? Object.keys(dataOf(was ?? emptyEl)) : []),
            ...(e.readingType === undefined ? [] : ['data-reading-type']),
          ],
        ),
        contentChildren(was, e.text, e.files, e.contentData, e.contentLang),
      );
    });
    return qel('qti-card', attrs, entries);
  }
  return qel(
    'qti-card',
    attrs,
    contentChildren(existing, input.text, input.files, input.contentData, input.contentLang),
  );
}

function catalogElements(item: ItemDocument): XmlElement[] {
  const info = catalogInfoOf(item);
  return info ? elementsOf(info, 'qti-catalog') : [];
}

/**
 * Adds the card, or replaces the card with the same support (one card per support per catalog).
 * Creates `qti-catalog-info` and the catalog when needed. Returns `null` for an input that cannot
 * be written (see {@link cardProblem}).
 */
export function upsertCard(
  item: ItemDocument,
  catalogId: string,
  input: CardInput,
): ItemDocument | null {
  if (cardProblem(input) !== null) return null;
  const info = catalogInfoOf(item);
  const catalogs = info ? elementsOf(info, 'qti-catalog') : [];
  const catalog = catalogs.find((c) => c.attributes['id'] === catalogId);
  const cards = catalog ? elementsOf(catalog, 'qti-card') : [];
  const old = cards.find((c) => c.attributes['support'] === input.support);
  const card = cardElement(input, old);
  const nextCatalog = catalog
    ? {
        ...catalog,
        children: old
          ? catalog.children.map((c) => (c === old ? card : c))
          : [...catalog.children, card],
      }
    : qel('qti-catalog', { id: catalogId }, [card]);
  const nextInfo = info
    ? {
        ...info,
        children: catalog
          ? info.children.map((c) => (c === catalog ? nextCatalog : c))
          : [...info.children, nextCatalog],
      }
    : qel('qti-catalog-info', {}, [nextCatalog]);
  return setCatalogInfo(item, nextInfo);
}

/**
 * Removes the card with this support. The last card gone removes the catalog, and the last
 * catalog removes `qti-catalog-info` (empty is left out). `catalogGone` tells the caller to remove
 * the references too.
 */
export function removeCard(
  item: ItemDocument,
  catalogId: string,
  support: string,
): { item: ItemDocument; catalogGone: boolean } {
  const info = catalogInfoOf(item);
  const catalog = catalogElements(item).find((c) => c.attributes['id'] === catalogId);
  if (!info || !catalog) return { item, catalogGone: false };
  const cards = elementsOf(catalog, 'qti-card');
  const left = cards.filter((c) => c.attributes['support'] !== support);
  if (left.length === cards.length) return { item, catalogGone: false };
  if (left.length === 0) return { item: removeCatalog(item, catalogId), catalogGone: true };
  const nextCatalog = {
    ...catalog,
    children: catalog.children.filter(
      (c) =>
        !(c.kind === 'element' && c.name === 'qti-card' && c.attributes['support'] === support),
    ),
  };
  return {
    item: setCatalogInfo(item, {
      ...info,
      children: info.children.map((c) => (c === catalog ? nextCatalog : c)),
    }),
    catalogGone: false,
  };
}

/** Removes a whole catalog (and `qti-catalog-info` when it was the last one). */
export function removeCatalog(item: ItemDocument, catalogId: string): ItemDocument {
  const info = catalogInfoOf(item);
  if (!info) return item;
  const children = info.children.filter(
    (c) => !(c.kind === 'element' && c.name === 'qti-catalog' && c.attributes['id'] === catalogId),
  );
  if (children.length === info.children.length) return item;
  const left = children.some((c) => c.kind === 'element');
  return setCatalogInfo(item, left ? { ...info, children } : null);
}

// ---- spoken text (used by the speech and check parts) -----------------------------------------

/** The card `spoken` of a catalog: the text the voice reads instead of the content. */
export function spokenCardOf(
  item: ItemDocument,
  catalogId: string | null | undefined,
): { text: string; lang: string } | null {
  const card = cardOf(catalogOf(item, catalogId), 'spoken');
  return card ? { text: card.text, lang: card.lang } : null;
}

/**
 * Writes (or with empty text removes) the card `spoken` in the catalog `catalogId`; the catalog is
 * made when it is not there. The caller puts `data-catalog-idref="<catalogId>"` on the content
 * (use {@link uniqueCatalogId} for a new id) and removes it when the catalog is gone.
 */
export function setSpokenCard(
  item: ItemDocument,
  catalogId: string,
  text: string,
  lang = '',
): { item: ItemDocument; catalogGone: boolean } {
  if (text.trim() === '') return removeCard(item, catalogId, 'spoken');
  const next = upsertCard(item, catalogId, { support: 'spoken', text, lang });
  return { item: next ?? item, catalogGone: false };
}

// ---- files -------------------------------------------------------------------------------------

const MIME_BY_EXTENSION: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  ogv: 'video/ogg',
  mov: 'video/quicktime',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  wav: 'audio/wav',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  pdf: 'application/pdf',
  html: 'text/html',
  htm: 'text/html',
  txt: 'text/plain',
  vtt: 'text/vtt',
  brf: 'text/plain',
  json: 'application/json',
  js: 'text/javascript',
  zip: 'application/zip',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

/** The media type of a file in the package, from its extension; `''` when it is not known. */
export function mimeTypeOfPath(href: string): string {
  const ext = /\.([A-Za-z0-9]+)(?:[?#].*)?$/.exec(href.trim())?.[1]?.toLowerCase();
  return ext ? (MIME_BY_EXTENSION[ext] ?? '') : '';
}
