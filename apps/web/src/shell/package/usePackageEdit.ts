import { cp } from '@qti3-editor/qti-model';
import { useMemo } from 'react';
import { useShell, useShellState } from '../context';
import { indexPackage, type PackageIndex } from './lines';
import type { PackageEdit } from './editApi';
import { packageEditOf } from './applyEdit';
import { usePackageStore } from './state';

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

/**
 * Applies an edit of the packing list to a fresh copy of the open package and writes the files that
 * changed back as one undo step of the packing list tab (`PackageEdit`, the contract with the label).
 * Questions open in a tab are not changed (their tab would write its own copy over it): the page says so.
 */
export function usePackageEdit(): PackageEdit {
  const { controller } = useShell();
  const docs = useShellState((s) => s.docs);
  return packageEditOf(controller, docs);
}
