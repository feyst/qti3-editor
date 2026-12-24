import { cp } from '@qti3-editor/qti-model';
import { createPackageData, type PackageData } from '@qti3-editor/platform';
import type { PackageEdit } from './editApi';
import { packageChangeKey, usePackageStore, type OpenDocChange } from './state';
import { pk } from './texts';

const MANIFEST = cp.MANIFEST_PATH;

/** What an edit of the open package needs from the controller. */
export interface PackageEditHost {
  packageData(): PackageData | null;
  announce(text: string): void;
  /** Files chosen for open questions that are not saved yet: a new file must not take their names. */
  chosenFiles?(): ReadonlyMap<string, Uint8Array>;
  setPackageFiles(
    files: ReadonlyMap<string, Uint8Array | null>,
    docId: string,
    changeKey: string,
  ): void;
  inOpenPackage(docId: string): boolean;
  pathOfDoc(docId: string): string;
  packageTabId(): string;
  /**
   * ADR 0062 §2d: the file of a question open in a tab, as the tab has it now (with what was typed
   * there). Null for a tab that cannot take a change of the package: a test, a shared text, or a
   * question in front that shows Scoring or XML.
   */
  openFile?(docId: string): Uint8Array | null;
  /**
   * Prepares the change of an open question to `bytes`. Returns the function that makes it, as one
   * step of that question's page; null when `bytes` is not a question it can show.
   */
  prepareOpenChange?(docId: string, bytes: Uint8Array, key: string): (() => OpenDocChange) | null;
}

const same = (a: Uint8Array | undefined, b: Uint8Array | undefined): boolean => a === b;

/**
 * Applies an edit of the packing list to a fresh copy of the open package and writes the files that
 * changed back as one undo step of the packing list tab (`PackageEdit`, the contract with the label).
 * Questions open in a tab are not changed (their tab would write its own copy over it): the page says so.
 */
export function packageEditOf(
  controller: PackageEditHost,
  docs: readonly { id: string; attrs: { title: string } }[],
): PackageEdit {
  return (run, key) => {
    const saved = controller.packageData();
    if (!saved) return false;
    // ---- ADR 0062 §2d ---- an open question takes part as its tab has it, not as it was last saved
    const takers = new Map<string, string>(); // path -> docId
    const overlay = new Map(saved.files.map((f) => [f.path, f]));
    for (const d of docs) {
      if (!controller.inOpenPackage(d.id)) continue;
      const path = controller.pathOfDoc(d.id);
      if (!overlay.has(path)) continue;
      const bytes = controller.openFile?.(d.id) ?? null;
      if (!bytes) continue;
      takers.set(path, d.id);
      overlay.set(path, { path, bytes });
    }
    const data = takers.size > 0 ? createPackageData([...overlay.values()]) : saved;
    const pkg = cp.openPackageData(data).opened?.package;
    if (!pkg) return false;
    const prior = new Map(pkg.files);
    const manifestOf = (p: cp.QtiPackage): Uint8Array | undefined =>
      cp.toPackageData(p, { finalize: false }).data.files.find((f) => f.path === MANIFEST)?.bytes;
    const manifestBefore = manifestOf(pkg);
    run(pkg);
    const manifestAfter = manifestOf(pkg);
    const changed: string[] = [];
    for (const path of new Set([...prior.keys(), ...pkg.files.keys()]))
      if (!same(prior.get(path), pkg.files.get(path))) changed.push(path);
    const text = (b: Uint8Array | undefined): string => (b ? cp.bytesToText(b) : '');
    const manifestChanged = text(manifestBefore) !== text(manifestAfter);
    if (changed.length === 0 && !manifestChanged) return false;
    // A question open in a tab gets the change as a step of its own page (ADR 0062 §2d). A tab that
    // cannot (a test, a shared text, a question in front without its page) keeps the old rule.
    const prepared: (() => OpenDocChange)[] = [];
    for (const d of docs) {
      if (!controller.inOpenPackage(d.id)) continue;
      const path = controller.pathOfDoc(d.id);
      if (!changed.includes(path)) continue;
      const bytes = pkg.files.get(path);
      const make =
        takers.get(path) === d.id && bytes
          ? (controller.prepareOpenChange?.(d.id, bytes, key) ?? null)
          : null;
      if (!make) {
        controller.announce(pk('openInTab', { title: d.attrs.title || d.id }));
        return false;
      }
      prepared.push(make);
    }
    const inTabs = new Set(takers.keys());
    const before = new Map<string, Uint8Array | null>();
    const after = new Map<string, Uint8Array | null>();
    for (const path of changed) {
      if (inTabs.has(path)) continue;
      before.set(path, data.files.find((f) => f.path === path)?.bytes ?? null);
      after.set(path, pkg.files.get(path) ?? null);
    }
    if (manifestChanged) {
      before.set(MANIFEST, data.files.find((f) => f.path === MANIFEST)?.bytes ?? null);
      after.set(MANIFEST, manifestAfter ?? null);
    }
    if (after.size > 0)
      controller.setPackageFiles(
        after,
        controller.packageTabId(),
        key.startsWith('package-') ? key : `${key}#${packageChangeKey('c')}`,
      );
    const opened = prepared.map((make) => make());
    const store = usePackageStore.getState();
    store.push({
      before,
      after,
      at: store.list.row,
      key,
      origin: 'list',
      ...(opened.length > 0 ? { docs: opened } : {}),
    });
    return true;
  };
}
