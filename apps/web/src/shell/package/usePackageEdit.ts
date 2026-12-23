import { testOutline } from '@qti3-editor/editor';
import { cp } from '@qti3-editor/qti-model';
import { useMemo } from 'react';
import { useShell, useShellState } from '../context';
import { indexPackage, type PackageIndex } from './lines';
import type { PackageEdit } from './editApi';
import { packageEditOf } from './applyEdit';
import { usePackageStore } from './state';
import { useTestStore } from '../test/state';
import { withLiveTests } from './liveTests';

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

/**
 * The open package as it reads now: like {@link usePackage}, but a test that is open in a tab counts
 * as its tab has it, not as it was last written. A test is edited in its tab and reaches the package
 * file only when it is saved, so the counts of the status bar and the Problems panel (which check
 * the test) must read the tab, or they report what the outline no longer shows (walkthrough 23 Dec, H3).
 */
export function useLivePackage(): { pkg: cp.QtiPackage; index: PackageIndex } | null {
  const { controller } = useShell();
  const loaded = usePackage();
  const docs = useShellState((s) => s.docs);
  const tests = useTestStore((s) => s.docs);
  return useMemo(() => {
    if (!loaded) return null;
    const live = new Map<string, Uint8Array>();
    for (const d of docs) {
      if (d.view !== 'test' || !controller.inOpenPackage(d.id)) continue;
      const state = tests[d.id];
      const path = controller.pathOfDoc(d.id);
      if (state && loaded.pkg.files.has(path))
        live.set(path, cp.textToBytes(testOutline.writeTestDocument(state.doc)));
    }
    const data = controller.packageData();
    if (live.size === 0 || !data) return loaded;
    const pkg = withLiveTests(data, live);
    return pkg ? { pkg, index: indexPackage(pkg) } : loaded;
  }, [loaded, docs, tests, controller]);
}
