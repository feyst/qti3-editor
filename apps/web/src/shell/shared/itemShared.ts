import { sharedText } from '@qti3-editor/editor';
import { cp } from '@qti3-editor/qti-model';
import type { EditorState } from '@tiptap/pm/state';
import { create } from 'zustand';
import type { ShellController } from '../controller';
import { itemToXml, tryParseItem } from '../itemModel';
import { filesSince, snapshotFiles } from '../undoJournal';

/**
 * Shared texts from the open question (ADR 0050 step 2b: *Insert › Shared text…*, *Make shared
 * text…*). The question in the tab is the one that counts: the package is opened with the item as
 * the page has it, the `cp` edit runs on that copy, the item goes back into the tab as one step of
 * the page (Ctrl+Z there takes it back) and the other files (a new stimulus, the manifest) go into
 * the open package, tied to that step (ADR 0062 §2c): Ctrl+Z takes the new stimulus away again.
 */

/** The dialogs about shared texts that act on the open question. */
export type ItemSharedDialog =
  | { kind: 'insert'; docId: string }
  | { kind: 'make'; docId: string; blocks: number[]; title: string };

interface ItemSharedStore {
  dialog: ItemSharedDialog | null;
  set: (dialog: ItemSharedDialog | null) => void;
}

export const useItemSharedStore = create<ItemSharedStore>((set) => ({
  dialog: null,
  set: (dialog) => {
    set({ dialog });
  },
}));

/** The open package with the question as the page has it now, or null. */
export function packageNow(controller: ShellController, docId: string): cp.QtiPackage | null {
  const data = controller.packageData();
  const path = controller.pathOfDoc(docId);
  if (!data?.files.some((f) => f.path === path)) return null;
  const pkg = cp.openPackageData(data).opened?.package ?? null;
  const item = controller.page.currentItem(docId);
  if (pkg && item) pkg.files.set(path, cp.textToBytes(itemToXml(item)));
  return pkg;
}

/** Why the open question cannot take a shared text, or null when it can. */
export function refusalOf(
  controller: ShellController,
  docId: string,
): 'noPackage' | 'notInPackage' | null {
  const data = controller.packageData();
  if (!data) return 'noPackage';
  if (!data.files.some((f) => f.path === controller.pathOfDoc(docId))) return 'notInPackage';
  return packageNow(controller, docId) ? null : 'noPackage';
}

/**
 * Runs `edit` on the package with the open question and writes the result back: the item into its
 * tab (one step of the page), the other files that changed and the manifest into the package.
 * Returns false when nothing changed.
 */
export function applyToOpenItem(
  controller: ShellController,
  docId: string,
  edit: (pkg: cp.QtiPackage) => boolean,
  changeKey: string,
): boolean {
  const pkg = packageNow(controller, docId);
  if (!pkg) return false;
  const before = new Map(pkg.files);
  if (!edit(pkg)) return false;
  const own = controller.pathOfDoc(docId);
  const next = tryParseItem(cp.bytesToText(pkg.files.get(own) ?? new Uint8Array()));
  if (!next) return false;
  const then = snapshotFiles(controller.packageData()?.files);
  const markId = controller.undoJournal.newId();
  if (!controller.page.replaceItem(docId, () => next, changeKey, { markId })) return false;
  const files = new Map<string, Uint8Array | null>();
  for (const [path, bytes] of pkg.files)
    if (path !== own && before.get(path) !== bytes) files.set(path, bytes);
  for (const path of before.keys()) if (!pkg.files.has(path)) files.set(path, null);
  const manifest = cp
    .toPackageData(pkg, { finalize: false })
    .data.files.find((f) => f.path === sharedText.MANIFEST)?.bytes;
  if (manifest) files.set(sharedText.MANIFEST, manifest);
  controller.setPackageFiles(files, docId, changeKey);
  // ADR 0062 G8: the new stimulus and the manifest belong to the step of the page; Ctrl+Z takes
  // them back with the item, Ctrl+Y brings them again.
  controller.recordFiles(
    docId,
    filesSince(then, snapshotFiles(controller.packageData()?.files)),
    markId,
  );
  return true;
}

/** The shared texts of the package that the question does not show yet, with their use. */
export function insertableTexts(
  pkg: cp.QtiPackage,
  docId: string,
): { path: string; title: string; usedBy: number }[] {
  const sheet = sharedText.readSheet(pkg);
  const row = sheet.rows.find((r) => r.path === docId);
  return sheet.columns.flatMap((c) =>
    c.kind === 'stimulus' && !c.missing && (row?.cells[c.key] ?? '') === ''
      ? [{ path: c.path, title: c.title, usedBy: sheet.feet[c.key]?.filled ?? 0 }]
      : [],
  );
}

/**
 * The top-level blocks of the page that the selection touches, as indexes among the element
 * children of `qti-item-body` (one block of the page is one element there). A selection that ends
 * at the very start of a block does not take that block along; a selected block (Esc) is one
 * block. Empty when nothing is selected.
 */
export function selectedBlocks(state: EditorState): number[] {
  const { selection } = state;
  if (selection.empty) return [];
  const from = selection.$from.index(0);
  const { $to } = selection;
  let to = $to.index(0);
  if ($to.depth === 0) to -= 1;
  else if (to > from && $to.parentOffset === 0) to -= 1;
  if (to < from) return [];
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}
