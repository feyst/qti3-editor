import {
  cp,
  parseItem,
  parseStimulus,
  parseXml,
  QTI_ASI_NAMESPACE,
  readStylesheets,
  writeStylesheets,
  type Stylesheet,
  serializeItem,
  serializeXml,
  type ItemDocument,
  type XmlDocument,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { MANIFEST, titleStem, type SheetEdit } from './sheet';

/**
 * Properties of a shared text and of its link in a question (ADR 0057): the attributes of
 * `qti-assessment-stimulus` (info§4.3: identifier, title, label, xml:lang, tool-name, tool-version,
 * data-*), of its `qti-stimulus-body` (info§5.137) and of a `qti-assessment-stimulus-ref`
 * (info§7.6, data-*); where the question shows the text (impl§3.7.7 Shared Stimulus: a docking
 * element with `data-stimulus-idref` and the class `qti-shared-stimulus`, ADR 0040); and a new,
 * empty shared text. Pure functions on a `QtiPackage`; edits change it in place and return the
 * paths that changed.
 */

type Attrs = Readonly<Record<string, string | undefined>>;

const isEl = (n: XmlNode, name: string): n is XmlElement => n.kind === 'element' && n.name === name;

const element = (
  name: string,
  attributes: Record<string, string>,
  children: XmlNode[] = [],
): XmlElement => ({
  kind: 'element',
  name,
  prefix: null,
  ns: QTI_ASI_NAMESPACE,
  namespaces: {},
  attributes,
  children,
});

function stimulusDoc(pkg: cp.QtiPackage, path: string): XmlDocument | null {
  const bytes = pkg.files.get(path);
  if (!bytes) return null;
  try {
    const doc = parseXml(cp.bytesToText(bytes));
    return doc.root.name === 'qti-assessment-stimulus' ? doc : null;
  } catch {
    return null;
  }
}

function itemDoc(pkg: cp.QtiPackage, path: string): ItemDocument | null {
  const bytes = pkg.files.get(path);
  if (!bytes) return null;
  try {
    const item = parseItem(cp.bytesToText(bytes));
    return item;
  } catch {
    return null;
  }
}

/** Sets `attributes` exactly (`undefined` or missing removes); true when something changed. */
function replaceAttributes(el: XmlElement, attributes: Attrs): boolean {
  const next = Object.fromEntries(
    Object.entries(attributes).filter((e): e is [string, string] => e[1] !== undefined),
  );
  const before = JSON.stringify(Object.entries(el.attributes).sort());
  if (before === JSON.stringify(Object.entries(next).sort())) return false;
  // Keep the order of the attributes that stay; new ones at the end.
  const ordered: Record<string, string> = {};
  for (const k of Object.keys(el.attributes)) {
    const v = next[k];
    if (v !== undefined) ordered[k] = v;
  }
  for (const [k, v] of Object.entries(next)) if (!(k in ordered)) ordered[k] = v;
  el.attributes = ordered;
  return true;
}

const write = (pkg: cp.QtiPackage, path: string, xml: string, before: string): SheetEdit => {
  if (xml === before) return { changed: [] };
  pkg.files.set(path, cp.textToBytes(xml));
  return { changed: [path] };
};

// ---- the shared text itself ------------------------------------------------------------------

/** `qti-assessment-stimulus` at `path` (its attributes), or null. */
export function stimulusElement(pkg: cp.QtiPackage, path: string): XmlElement | null {
  return stimulusDoc(pkg, path)?.root ?? null;
}

/** `qti-stimulus-body` of the stimulus at `path`, or null. */
export function stimulusBodyElement(pkg: cp.QtiPackage, path: string): XmlElement | null {
  return (
    stimulusDoc(pkg, path)?.root.children.find((c): c is XmlElement =>
      isEl(c, 'qti-stimulus-body'),
    ) ?? null
  );
}

/** The stimulus at `path` with exactly these attributes on its root; the rest stays. */
export function setStimulusAttributes(
  pkg: cp.QtiPackage,
  path: string,
  attributes: Attrs,
): SheetEdit {
  const doc = stimulusDoc(pkg, path);
  if (!doc) return { changed: [] };
  const before = serializeXml(doc);
  if (!replaceAttributes(doc.root, attributes)) return { changed: [] };
  return write(pkg, path, serializeXml(doc), before);
}

/** The style sheets (`qti-stylesheet`, info§7.36) of the stimulus at `path`. */
export function stimulusStylesheets(pkg: cp.QtiPackage, path: string): Stylesheet[] {
  const doc = stimulusDoc(pkg, path);
  return doc ? readStylesheets(doc.root) : [];
}

/** The stimulus at `path` with exactly these style sheets, before its text (XSD order). */
export function setStimulusStylesheets(
  pkg: cp.QtiPackage,
  path: string,
  list: readonly Stylesheet[],
): SheetEdit {
  const doc = stimulusDoc(pkg, path);
  if (!doc) return { changed: [] };
  const before = serializeXml(doc);
  return write(pkg, path, serializeXml({ ...doc, root: writeStylesheets(doc.root, list) }), before);
}

/** The stimulus at `path` with exactly these attributes on its `qti-stimulus-body`. */
export function setStimulusBodyAttributes(
  pkg: cp.QtiPackage,
  path: string,
  attributes: Attrs,
): SheetEdit {
  const doc = stimulusDoc(pkg, path);
  const body = doc?.root.children.find((c): c is XmlElement => isEl(c, 'qti-stimulus-body'));
  if (!doc || !body) return { changed: [] };
  const before = serializeXml(doc);
  if (!replaceAttributes(body, attributes)) return { changed: [] };
  return write(pkg, path, serializeXml(doc), before);
}

/**
 * `stem` as an identifier of a stimulus that no other stimulus of the package has (the one at
 * `exceptPath` does not count): a letter or `_` first, else `S-` before it; `-2`, `-3` after it
 * when it is taken.
 */
export function freeStimulusIdentifier(
  pkg: cp.QtiPackage,
  stem: string,
  exceptPath?: string,
): string {
  const taken = new Set<string>();
  for (const [p] of pkg.files) {
    const root = p.endsWith('.xml') && p !== exceptPath ? stimulusDoc(pkg, p)?.root : undefined;
    const id = root?.attributes['identifier'];
    if (id) taken.add(id);
  }
  const base = /^[A-Za-z_]/.test(stem) ? stem : `S-${stem}`;
  let identifier = base;
  for (let i = 2; taken.has(identifier); i++) identifier = `${base}-${String(i)}`;
  return identifier;
}

/**
 * The identifier a shared text with this title gets (walkthrough H6): the title in lower case,
 * with `-` between the words, as its file name has it; unique among the stimuli of the package.
 */
export function identifierForTitle(pkg: cp.QtiPackage, title: string, path: string): string {
  return freeStimulusIdentifier(pkg, titleStem(title), path);
}

/**
 * A new shared text: `stimuli/<title>.xml` with an empty paragraph as its text, and a resource of
 * type `imsqti_stimulus_xmlv3p0` on the package list (`cp.addStimulus`). The identifier follows the
 * file name and is unique among the stimuli of the package.
 */
export function newSharedText(
  pkg: cp.QtiPackage,
  init: { title: string; lang?: string; path: string },
): SheetEdit & { path: string } {
  const stem = (init.path.split('/').pop() ?? 'shared-text').replace(/\.xml$/, '');
  const identifier = freeStimulusIdentifier(pkg, stem);
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const lang = init.lang ? ` xml:lang="${esc(init.lang)}"` : '';
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<qti-assessment-stimulus xmlns="${QTI_ASI_NAMESPACE}" identifier="${esc(identifier)}" ` +
    `title="${esc(init.title)}"${lang}>\n  <qti-stimulus-body>\n    <p></p>\n  </qti-stimulus-body>\n` +
    `</qti-assessment-stimulus>\n`;
  cp.addStimulus(pkg, parseStimulus(xml), { path: init.path });
  return { path: init.path, changed: [init.path, MANIFEST] };
}

// ---- the link in a question --------------------------------------------------------------------

const refsOf = (item: ItemDocument): XmlElement[] =>
  item.root.children.filter((c): c is XmlElement => isEl(c, 'qti-assessment-stimulus-ref'));

/** The `qti-assessment-stimulus-ref` of the item at `itemPath` that points to `stimulusPath`. */
export function stimulusRefElement(
  pkg: cp.QtiPackage,
  itemPath: string,
  stimulusPath: string,
): XmlElement | null {
  const item = itemDoc(pkg, itemPath);
  if (!item) return null;
  return (
    refsOf(item).find(
      (r) => cp.resolvePackagePath(itemPath, r.attributes['href'] ?? '') === stimulusPath,
    ) ?? null
  );
}

/** The reference `refIdentifier` of the item with exactly these attributes. */
export function setStimulusRefAttributes(
  pkg: cp.QtiPackage,
  itemPath: string,
  refIdentifier: string,
  attributes: Attrs,
): SheetEdit {
  const item = itemDoc(pkg, itemPath);
  const ref = item && refsOf(item).find((r) => r.attributes['identifier'] === refIdentifier);
  if (!item || !ref) return { changed: [] };
  const before = serializeItem(item);
  if (!replaceAttributes(ref, attributes)) return { changed: [] };
  return write(pkg, itemPath, serializeItem(item), before);
}

// ---- where the question shows it (impl§3.7.7, ADR 0040) ---------------------------------------

/**
 * Where the question shows the shared text: the player decides (no docking element), above the
 * question (a docking element first in the item body), left or right of it (the `qti-layout-row`
 * form of impl§3.7.7), or somewhere else the author put it (`other`: kept, not rewritten until the
 * author chooses a place).
 */
export type SharedTextPlace = 'player' | 'above' | 'left' | 'right' | 'other';

const ROW = /(^|\s)qti-layout-row(\s|$)/;
const COL = /(^|\s)qti-layout-col(\d+)(\s|$)/;
const DOCK_CLASS = 'qti-shared-stimulus';

const hasClass = (el: XmlElement, re: RegExp): boolean => re.test(el.attributes['class'] ?? '');
const elementsOf = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');
const isDock = (n: XmlNode): n is XmlElement =>
  n.kind === 'element' && n.attributes['data-stimulus-idref'] !== undefined;
const blank = (n: XmlNode): boolean => n.kind === 'text' && n.value.trim() === '';

const bodyOf = (item: ItemDocument): XmlElement | undefined =>
  item.root.children.find((c): c is XmlElement => isEl(c, 'qti-item-body'));

interface Row {
  readonly row: XmlElement;
  /** The column with only docking elements (or that is itself one, the flat form). */
  readonly dock: XmlElement;
  readonly other: XmlElement;
  readonly side: 'left' | 'right';
}

/** The left/right form of ADR 0040 §4, if the body has it. */
function layoutRow(body: XmlElement): Row | null {
  const kids = body.children.filter((c) => !blank(c));
  const row = kids[0];
  if (kids.length !== 1 || row?.kind !== 'element' || !isEl(row, 'div') || !hasClass(row, ROW))
    return null;
  const cols = elementsOf(row);
  if (cols.length !== 2 || row.children.some((c) => c.kind === 'text' && !blank(c))) return null;
  const [a, b] = cols as [XmlElement, XmlElement];
  if (!cols.every((c) => isEl(c, 'div') && hasClass(c, COL))) return null;
  const width = (c: XmlElement) => Number(COL.exec(c.attributes['class'] ?? '')?.[2] ?? 0);
  if (width(a) + width(b) !== 12) return null;
  const dockCol = (c: XmlElement): boolean =>
    c.attributes['data-stimulus-idref'] !== undefined ||
    (elementsOf(c).length > 0 && c.children.every((k) => isDock(k) || blank(k)));
  if (dockCol(a)) return { row, dock: a, other: b, side: 'left' };
  if (dockCol(b)) return { row, dock: b, other: a, side: 'right' };
  return null;
}

function findDock(nodes: readonly XmlNode[], id: string): boolean {
  return nodes.some(
    (n) =>
      n.kind === 'element' &&
      (n.attributes['data-stimulus-idref'] === id || findDock(n.children, id)),
  );
}

/** Where the item shows the shared text of reference `refIdentifier`. */
export function placeOf(item: ItemDocument, refIdentifier: string): SharedTextPlace {
  const body = bodyOf(item);
  if (!body || !findDock(body.children, refIdentifier)) return 'player';
  const row = layoutRow(body);
  if (
    row &&
    (row.dock.attributes['data-stimulus-idref'] === refIdentifier ||
      findDock(row.dock.children, refIdentifier))
  )
    return row.side;
  const first = body.children.find((c) => !blank(c));
  if (first && isDock(first) && first.attributes['data-stimulus-idref'] === refIdentifier)
    return 'above';
  return 'other';
}

/** Takes the docking elements of `id` out of `parent` (deep). */
function removeDocks(parent: XmlElement, id: string): void {
  parent.children = parent.children.filter(
    (c) => !(c.kind === 'element' && c.attributes['data-stimulus-idref'] === id),
  );
  for (const c of elementsOf(parent)) removeDocks(c, id);
}

const dockElement = (id: string): XmlElement =>
  element('div', { class: DOCK_CLASS, 'data-stimulus-idref': id });

/** The docking elements of a column in the nested form (the flat form becomes one inside it). */
function docksOf(col: XmlElement): XmlElement[] {
  if (isDock(col)) {
    const { class: cls = '', ...rest } = col.attributes;
    const kept = cls
      .split(/\s+/)
      .filter((c) => c !== '' && !COL.test(c))
      .join(' ');
    return [element('div', { ...rest, class: kept || DOCK_CLASS })];
  }
  return elementsOf(col);
}

/**
 * Puts the shared text of reference `refIdentifier` where `place` says (ADR 0040): `player`
 * removes its docking elements; `above` puts one first in the item body; `left`/`right` put it in
 * the stimulus column of a `qti-layout-row` (6/6, or the widths that are there), the question in
 * the other column. A row left with only the question becomes plain content again. Other shared
 * texts in the stimulus column stay there, in the order of the references.
 */
export function placeSharedText(
  pkg: cp.QtiPackage,
  itemPath: string,
  refIdentifier: string,
  place: Exclude<SharedTextPlace, 'other'>,
): SheetEdit {
  const item = itemDoc(pkg, itemPath);
  if (!item) return { changed: [] };
  const before = serializeItem(item);
  if (!placeIn(item, refIdentifier, place)) return { changed: [] };
  return write(pkg, itemPath, serializeItem(item), before);
}

/**
 * The same for an item as the page has it (Properties of a shared text in the question, ADR 0050
 * step 3b): a new item, or null when nothing changes.
 */
export function placeInItem(
  item: ItemDocument,
  refIdentifier: string,
  place: Exclude<SharedTextPlace, 'other'>,
): ItemDocument | null {
  const copy = parseItem(serializeItem(item));
  return placeIn(copy, refIdentifier, place) ? copy : null;
}

/**
 * *Place at the cursor* (ADR 0050 step 3b): one docking element of `refIdentifier` (impl§3.7.7,
 * ADR 0040) before block `index` of the page (the element children of `qti-item-body`; the length
 * puts it last); its old docking elements go. The place is then `above` (first) or `other`. Null
 * when nothing changes, for an unknown reference, and while the item has the left/right form (the
 * row is one block of the page: choose a place there first).
 */
export function placeAtBlock(
  item: ItemDocument,
  refIdentifier: string,
  index: number,
): ItemDocument | null {
  const copy = parseItem(serializeItem(item));
  const body = bodyOf(copy);
  if (!body || !refsOf(copy).some((r) => r.attributes['identifier'] === refIdentifier)) return null;
  if (layoutRow(body)) return null;
  const blocks = body.children.filter((c): c is XmlElement => c.kind === 'element');
  const target = blocks[index];
  const ours = (n: XmlNode | undefined): boolean =>
    n !== undefined && isDock(n) && n.attributes['data-stimulus-idref'] === refIdentifier;
  if (ours(target) || ours(blocks[index - 1])) return null;
  removeDocks(body, refIdentifier);
  const at = target ? body.children.indexOf(target) : body.children.length;
  body.children = [
    ...body.children.slice(0, at),
    dockElement(refIdentifier),
    ...body.children.slice(at),
  ];
  return copy;
}

/** Moves the docking elements of `refIdentifier` in `item` (in place); false when nothing changes. */
function placeIn(
  item: ItemDocument,
  refIdentifier: string,
  place: Exclude<SharedTextPlace, 'other'>,
): boolean {
  const body = bodyOf(item);
  if (!body || !refsOf(item).some((r) => r.attributes['identifier'] === refIdentifier))
    return false;
  if (placeOf(item, refIdentifier) === place) return false;

  // Take the text out, and unwrap a row that only had the question left.
  const row = layoutRow(body);
  let docks: XmlElement[] = [];
  let widths: [number, number] = [6, 6];
  if (row) {
    const width = (c: XmlElement) => Number(COL.exec(c.attributes['class'] ?? '')?.[2] ?? 6);
    widths = [width(row.dock), width(row.other)];
    docks = docksOf(row.dock).filter((d) => d.attributes['data-stimulus-idref'] !== refIdentifier);
    body.children = [...row.other.children];
  }
  removeDocks(body, refIdentifier);
  const order = refsOf(item).map((r) => r.attributes['identifier'] ?? '');
  const byRef = (a: XmlElement, b: XmlElement) =>
    order.indexOf(a.attributes['data-stimulus-idref'] ?? '') -
    order.indexOf(b.attributes['data-stimulus-idref'] ?? '');

  const side = place === 'left' || place === 'right' ? place : row?.side;
  if (place === 'left' || place === 'right') docks = [...docks, dockElement(refIdentifier)];
  if (side && docks.length > 0) {
    docks.sort(byRef);
    const dockCol = element('div', { class: `qti-layout-col${String(widths[0])}` }, docks);
    const content = element(
      'div',
      { class: `qti-layout-col${String(widths[1])}` },
      body.children.filter((c) => !blank(c)),
    );
    const cols = side === 'left' ? [dockCol, content] : [content, dockCol];
    body.children = [element('div', { class: 'qti-layout-row' }, cols)];
  }
  if (place === 'above') body.children = [dockElement(refIdentifier), ...body.children];
  return true;
}
