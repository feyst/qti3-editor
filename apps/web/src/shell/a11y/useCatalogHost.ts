import type { DialogRequest } from '@qti3-editor/editor';
import { useShell, useShellState } from '../context';
import type { Doc } from '../store';
import type { CatalogHost } from './catalogActions';
import { stimulusCatalogHost } from './stimulusCatalogHost';

/**
 * The editor and the item of a document as the catalog actions need them; for a shared text its
 * page and its stimulus file. `null` while the page is not shown.
 */
export function useCatalogHost(doc: Doc): CatalogHost | null {
  const { controller } = useShell();
  // Every change of the page or of the item goes through the store, so this stays current.
  useShellState((s) => s.docs);
  // A shared text is changed in the files of the package.
  useShellState((s) => s.pkg);
  if (doc.view === 'sharedText') return stimulusCatalogHost(controller, doc.id);
  const editor = controller.page.editor(doc.id);
  if (!editor) return null;
  return {
    editor,
    item: () => editor.currentItem(),
    edit: (change, key, join) =>
      controller.page.editItem(doc.id, change, key, join ? { join } : {}),
  };
}

/** Opens a catalog dialog from outside the page (Properties, the table). */
export function useOpenCatalogDialog(
  doc: Doc,
): (request: Extract<DialogRequest, { kind: 'catalog' }>) => void {
  const { store } = useShell();
  return (request) => {
    store.getState().update(doc.id, (d) => {
      d.page.dialog = request;
    });
  };
}
