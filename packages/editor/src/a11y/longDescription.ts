import type { ItemDocument } from '@qti3-editor/qti-model';
import { cardOf, catalogOf, removeCard, uniqueCatalogId, upsertCard } from './catalog';

/**
 * The long description of a picture is the card `long-description` of a catalog the picture points
 * at with `data-catalog-idref` (ADR 0043; info§5.26, impl§3.7.10). Thin adapter over `catalog.ts`:
 * the generic card dialog of the catalog part works on text and words, not on a picture, so this is the
 * one place to replace when it does.
 */

export const LONG_DESCRIPTION = 'long-description';
const CATALOG_REF = 'data-catalog-idref';

/** The catalog a node points at (`data-catalog-idref`), `null` when none. */
export const idrefOfData = (data: Readonly<Record<string, string>> | undefined): string | null =>
  data?.[CATALOG_REF] ?? null;

/** The long description (plain text) the catalog has, `''` when there is none. */
export function readLongDescription(item: ItemDocument, idref: string | null): string {
  return cardOf(catalogOf(item, idref), LONG_DESCRIPTION)?.text ?? '';
}

/**
 * The item with the long description written, and the `data-catalog-idref` the picture must carry
 * afterwards (`null`: take it off). An empty text removes the card; the last card gone removes the
 * catalog. A catalog that has other cards stays and keeps its reference.
 */
export function writeLongDescription(
  item: ItemDocument,
  idref: string | null,
  text: string,
): { item: ItemDocument; idref: string | null } {
  if (text.trim() === '') {
    if (idref === null) return { item, idref: null };
    const { item: next, catalogGone } = removeCard(item, idref, LONG_DESCRIPTION);
    return { item: next, idref: catalogGone ? null : idref };
  }
  const id = idref ?? uniqueCatalogId(item, 'alt-img');
  const next = upsertCard(item, id, { support: LONG_DESCRIPTION, text });
  return { item: next ?? item, idref: next ? id : idref };
}
