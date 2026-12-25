import { closeHistory } from '@tiptap/pm/history';
import {
  catalogIdrefOf,
  catalogOf,
  catalogRefCount,
  glossaryIdBase,
  linkCatalogBlock,
  linkCatalogRow,
  linkCatalogWords,
  otherWordPlaces,
  removeCard,
  uniqueCatalogId,
  unlinkCatalog,
  upsertCard,
  type CardInput,
  type CatalogData,
  type CatalogTarget,
  type PageEditor,
} from '@qti3-editor/editor';
import type { ItemDocument, XmlElement, XmlNode } from '@qti3-editor/qti-model';

const CATALOG_IDREF = 'data-catalog-idref';

/**
 * What the catalog dialogs and Properties do (ADR 0043): the catalog is in the item (one undo
 * step through `edit`), the references are in the page (one undo step in the page). The item is
 * changed first: when only one of the two is undone, a catalog without a reference is left
 * (harmless), never a reference without a catalog (CAT-01).
 */
export interface CatalogHost {
  editor: PageEditor;
  /**
   * The catalog of a text that is not in the page (a custom question): its references are there
   * already and stay; the host takes them out when the catalog is gone.
   */
  fixed?: string;
  /** The item as Save would write it now. */
  item(): ItemDocument;
  /** Called before the text gets or loses a reference, by a host that keeps the file itself. */
  prepare?(): void;
  /** Changes the item outside the page body; `false` when the change was refused. */
  edit(
    change: (item: ItemDocument) => ItemDocument | null,
    key: string,
    /** One step of the page with the change of the text made just before it. */
    join?: boolean,
  ): boolean;
}

let counter = 0;
const changeKey = (): string => {
  counter += 1;
  return `catalog-${String(Date.now())}-${String(counter)}`;
};

export const targetIdBase = (target: CatalogTarget): string =>
  target.kind === 'word' ? glossaryIdBase(target.text) : target.idBase;

const isElement = (c: XmlNode, name: string): c is XmlElement =>
  c.kind === 'element' && c.name === name;

/** The `qti-stimulus-body` of the shared text the host keeps. */
const bodyOf = (item: ItemDocument): XmlElement | undefined =>
  item.root.children.find((c): c is XmlElement => isElement(c, 'qti-stimulus-body'));

/** The stimulus with its text as a whole pointing at the catalog (`null` removes the reference). */
function withBodyRef(item: ItemDocument, idref: string | null): ItemDocument {
  const children = item.root.children.map((c) =>
    isElement(c, 'qti-stimulus-body')
      ? { ...c, attributes: { ...c.attributes, [CATALOG_IDREF]: idref ?? undefined } }
      : c,
  );
  return { ...item, root: { ...item.root, children } };
}

/** Where the target points now; the reference of a whole text is in the file of the host. */
const idrefOf = (host: CatalogHost, target: CatalogTarget): string | null =>
  target.kind === 'body'
    ? (bodyOf(host.item())?.attributes[CATALOG_IDREF] ?? null)
    : catalogIdrefOf(host.editor.view.state, target);

/** The catalog of the target (and its id), as the item has it now. */
export function targetCatalog(
  host: CatalogHost,
  target: CatalogTarget,
): { idref: string | null; catalog: CatalogData | null } {
  const idref = host.fixed ?? idrefOf(host, target);
  return { idref, catalog: idref ? catalogOf(host.item(), idref) : null };
}

/** Number of places of the same word that point at no catalog yet. */
export const unlinkedPlaces = (host: CatalogHost, target: CatalogTarget): number =>
  target.kind === 'word' ? otherWordPlaces(host.editor.view.state.doc, target).length : 0;

/**
 * Writes the card into the catalog of the target (made when it is not there) and makes the
 * target, and with `alsoLink` the other places of the same word, point at it.
 */
export function commitCard(
  host: CatalogHost,
  target: CatalogTarget,
  input: CardInput,
  opts: { alsoLink?: boolean } = {},
): { ok: boolean; id: string; linked: number } {
  const fixed = host.fixed;
  if (fixed !== undefined) {
    const done = host.edit((item) => upsertCard(item, fixed, input), changeKey());
    return { ok: done, id: fixed, linked: 0 };
  }
  const { view } = host.editor;
  const existing = idrefOf(host, target);
  const id = existing ?? uniqueCatalogId(host.item(), targetIdBase(target));
  host.prepare?.();
  if (target.kind === 'body') {
    const done = host.edit((item) => {
      const next = upsertCard(item, id, input);
      return next ? withBodyRef(next, id) : null;
    }, changeKey());
    return { ok: done, id, linked: done && !existing ? 1 : 0 };
  }
  // The links in the text come first and the catalog after them: both are then one step of the
  // page, and one Ctrl+Z takes the entry and its links back together.
  view.dispatch(closeHistory(view.state.tr));
  let linked = 0;
  if (target.kind === 'block') {
    if (target.idref !== id && linkCatalogBlock(view, target.pos, id)) linked = 1;
  } else if (target.kind === 'row') {
    if (target.idref !== id && linkCatalogRow(view, target.pos, target.rowId, id)) linked = 1;
  } else {
    const ranges = [target, ...(opts.alsoLink ? otherWordPlaces(view.state.doc, target) : [])];
    linked = linkCatalogWords(view, ranges, id);
  }
  const ok = host.edit((item) => upsertCard(item, id, input), changeKey(), true);
  if (!ok) return { ok: false, id, linked };
  return { ok: true, id, linked };
}

/**
 * Removes one card. The last card gone removes the catalog and every reference to it (the word
 * in all its places, or the block).
 */
export function dropCard(
  host: CatalogHost,
  target: CatalogTarget,
  support: string,
): { ok: boolean; catalogGone: boolean } {
  const idref = host.fixed ?? idrefOf(host, target);
  if (!idref) return { ok: false, catalogGone: false };
  if (host.fixed !== undefined) {
    let catalogGone = false;
    const done = host.edit((item) => {
      const r = removeCard(item, idref, support);
      catalogGone = r.catalogGone;
      return r.item === item ? null : r.item;
    }, changeKey());
    return { ok: done, catalogGone: done && catalogGone };
  }
  host.prepare?.();
  if (target.kind === 'body') {
    let catalogGone = false;
    const done = host.edit((item) => {
      const r = removeCard(item, idref, support);
      catalogGone = r.catalogGone;
      if (r.item === item) return null;
      return catalogGone ? withBodyRef(r.item, null) : r.item;
    }, changeKey());
    return { ok: done, catalogGone: done && catalogGone };
  }
  // The links go first and the catalog after them: one step of the page (see `commitCard`).
  const current = host.item();
  const gone = removeCard(current, idref, support);
  if (gone.item === current) return { ok: false, catalogGone: false };
  host.editor.view.dispatch(closeHistory(host.editor.view.state.tr));
  if (gone.catalogGone) unlinkCatalog(host.editor.view, idref);
  const ok = host.edit(
    (item) => {
      const r = removeCard(item, idref, support);
      return r.item === item ? null : r.item;
    },
    changeKey(),
    true,
  );
  return { ok, catalogGone: ok && gone.catalogGone };
}

/** How many places use the catalog. */
export const placesOf = (host: CatalogHost, idref: string): number =>
  catalogRefCount(host.editor.view.state.doc, idref);
