import { testOutline } from '@qti3-editor/editor';
import { cp } from '@qti3-editor/qti-model';
import { useMemo } from 'react';
import { useShell, useShellState } from '../context';
import { activeDoc, isPackageView } from '../store';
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
 * The files of the open documents that read differently from the open package, by package path: a
 * test that is open in a tab counts as its tab has it, not as it was last written (walkthrough 23
 * Dec, H3), and so does a question that is open and not saved (web walkthrough 24 Dec, M1 and M2).
 * Questions are read only away from a question page: that page lists its own problems, and reading
 * the package again on every key press there is not worth it.
 */
export function useLiveFiles(): ReadonlyMap<string, Uint8Array> {
  const { controller } = useShell();
  const revision = usePackageStore((s) => s.list.revision);
  const summary = useShellState((s) => s.pkg);
  const docs = useShellState((s) => s.docs);
  const tests = useTestStore((s) => s.docs);
  const activeView = useShellState((s) => activeDoc(s)?.view);
  const onQuestion =
    activeView !== undefined && activeView !== 'test' && !isPackageView(activeView);
  return useMemo(() => {
    const live = new Map<string, Uint8Array>();
    const paths = new Set(controller.packageData()?.files.map((f) => f.path));
    for (const d of docs) {
      if (!controller.inOpenPackage(d.id)) continue;
      const path = controller.pathOfDoc(d.id);
      if (!paths.has(path)) continue;
      if (d.view === 'test') {
        const state = tests[d.id];
        if (state) live.set(path, cp.textToBytes(testOutline.writeTestDocument(state.doc)));
      } else if (!onQuestion && d.view !== 'sharedText' && d.status.kind !== 'saved') {
        const bytes = controller.openFile(d.id);
        if (bytes) live.set(path, bytes);
      }
    }
    return live;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, summary, docs, tests, onQuestion, controller]);
}

/** The open package as it reads now: {@link usePackage} with the {@link useLiveFiles} in it. */
export function useLivePackage(): { pkg: cp.QtiPackage; index: PackageIndex } | null {
  const { controller } = useShell();
  const loaded = usePackage();
  const live = useLiveFiles();
  return useMemo(() => {
    if (!loaded) return null;
    const data = controller.packageData();
    if (live.size === 0 || !data) return loaded;
    const pkg = withLiveTests(data, live);
    return pkg ? { pkg, index: indexPackage(pkg) } : loaded;
  }, [loaded, live, controller]);
}

/**
 * The package the "not right yet" counts of a page are about: {@link useLivePackage}, and before
 * anything was saved the package the first save would make, so a test counts the to-dos of its new
 * questions (desktop walkthrough 25 Dec, M4).
 */
export function useCountedPackage(): { pkg: cp.QtiPackage; index: PackageIndex } | null {
  const { controller } = useShell();
  const live = useLivePackage();
  const docs = useShellState((s) => s.docs);
  const tests = useTestStore((s) => s.docs);
  const unsaved = useMemo(() => {
    if (live) return null;
    const data = controller.unsavedData();
    const pkg = data ? withLiveTests(data, new Map()) : null;
    return pkg ? { pkg, index: indexPackage(pkg) } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, docs, tests, controller]);
  return live ?? unsaved;
}
