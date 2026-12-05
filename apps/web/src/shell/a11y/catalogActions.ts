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
import type { ItemDocument } from '@qti3-editor/qti-model';

/**
 * What the catalog dialogs and Properties do (ADR 0043): the catalog is in the item (one undo
 * step through `edit`), the references are in the page (one undo step in the page). The item is
 * changed first: when only one of the two is undone, a catalog without a reference is left
 * (harmless), never a reference without a catalog (CAT-01).
 */
export interface CatalogHost {
  editor: PageEditor;
  /** The item as Save would write it now. */
  item(): ItemDocument;
  /** Changes the item outside the page body; `false` when the change was refused. */
  edit(change: (item: ItemDocument) => ItemDocument | null, key: string): boolean;
}

let counter = 0;
const changeKey = (): string => {
  counter += 1;
  return `catalog-${String(Date.now())}-${String(counter)}`;
};

export const targetIdBase = (target: CatalogTarget): string =>
  target.kind === 'word' ? glossaryIdBase(target.text) : target.idBase;

/** The catalog of the target (and its id), as the item has it now. */
export function targetCatalog(
  host: CatalogHost,
  target: CatalogTarget,
): { idref: string | null; catalog: CatalogData | null } {
  const idref = catalogIdrefOf(host.editor.view.state, target);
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
  const { view } = host.editor;
  const existing = catalogIdrefOf(view.state, target);
  let id = existing ?? '';
  const ok = host.edit((item) => {
    id = existing ?? uniqueCatalogId(item, targetIdBase(target));
    return upsertCard(item, id, input);
  }, changeKey());
  if (!ok) return { ok: false, id, linked: 0 };
  let linked = 0;
  if (target.kind === 'block') {
    if (target.idref !== id && linkCatalogBlock(view, target.pos, id)) linked = 1;
  } else if (target.kind === 'row') {
    if (target.idref !== id && linkCatalogRow(view, target.pos, target.rowId, id)) linked = 1;
  } else {
    const ranges = [target, ...(opts.alsoLink ? otherWordPlaces(view.state.doc, target) : [])];
    linked = linkCatalogWords(view, ranges, id);
  }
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
  const idref = catalogIdrefOf(host.editor.view.state, target);
  if (!idref) return { ok: false, catalogGone: false };
  const gone = { value: false };
  const ok = host.edit((item) => {
    const r = removeCard(item, idref, support);
    gone.value = r.catalogGone;
    return r.item === item ? null : r.item;
  }, changeKey());
  if (ok && gone.value) unlinkCatalog(host.editor.view, idref);
  return { ok, catalogGone: ok && gone.value };
}

/** How many places use the catalog. */
export const placesOf = (host: CatalogHost, idref: string): number =>
  catalogRefCount(host.editor.view.state.doc, idref);
