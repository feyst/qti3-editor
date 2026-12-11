import { cp } from '@qti3-editor/qti-model';
import { useMemo } from 'react';
import { useShell, useShellState } from '../context';
import { indexPackage, type PackageIndex } from './lines';
import type { PackageEdit } from './editApi';
import { PACKAGE_TAB_ID, packageChangeKey, usePackageStore } from './state';
import { pk } from './texts';

const MANIFEST = cp.MANIFEST_PATH;

/** The open package as the model has it and its index (null without a package, or when it cannot be read). */
export function usePackage(): { pkg: cp.QtiPackage; index: PackageIndex } | null {
  const { controller } = useShell();
  const revision = usePackageStore((s) => s.list.revision);
  const summary = useShellState((s) => s.pkg);
  return useMemo(() => {
    const data = controller.packageData();
    const pkg = data ? cp.openPackageData(data).opened?.package : undefined;
    return pkg ? { pkg, index: indexPackage(pkg) } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, summary, controller]);
}

const same = (a: Uint8Array | undefined, b: Uint8Array | undefined): boolean => a === b;

/**
 * Applies an edit of the packing list to a fresh copy of the open package and writes the files that
 * changed back as one undo step of the packing list tab (`PackageEdit`, the contract with the label).
 * Questions open in a tab are not changed (their tab would write its own copy over it): the page says so.
 */
export function usePackageEdit(): PackageEdit {
  const { controller } = useShell();
  const docs = useShellState((s) => s.docs);
  return (run, key) => {
    const data = controller.packageData();
    const pkg = data ? cp.openPackageData(data).opened?.package : undefined;
    if (!data || !pkg) return false;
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
    const open = docs.find((d) => changed.includes(d.id));
    if (open) {
      controller.announce(pk('openInTab', { title: open.attrs.title || open.id }));
      return false;
    }
    const before = new Map<string, Uint8Array | null>();
    const after = new Map<string, Uint8Array | null>();
    for (const path of changed) {
      before.set(path, data.files.find((f) => f.path === path)?.bytes ?? null);
      after.set(path, pkg.files.get(path) ?? null);
    }
    if (manifestChanged) {
      before.set(MANIFEST, data.files.find((f) => f.path === MANIFEST)?.bytes ?? null);
      after.set(MANIFEST, manifestAfter ?? null);
    }
    controller.setPackageFiles(
      after,
      PACKAGE_TAB_ID,
      key.startsWith('package-') ? key : `${key}#${packageChangeKey('c')}`,
    );
    const store = usePackageStore.getState();
    store.push({ before, after, at: store.list.row, key });
    return true;
  };
}
