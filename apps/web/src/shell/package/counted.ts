import { testOutline } from '@qti3-editor/editor';
import { cp } from '@qti3-editor/qti-model';
import type { PackageData } from '@qti3-editor/platform';
import type { Doc } from '../store';
import { useTestStore } from '../test/state';
import { indexPackage, type PackageIndex } from './lines';
import { withLiveTests } from './liveTests';

/** What of the controller says how the package reads now. */
export interface CountedSource {
  packageData(): PackageData | null;
  unsavedData(): PackageData | null;
  inOpenPackage(docId: string): boolean;
  pathOfDoc(docId: string): string;
  openFile(docId: string): Uint8Array | null | undefined;
}

type TestDocs = ReturnType<typeof useTestStore.getState>['docs'];

/**
 * The files of the open documents that read differently from the open package, by package path
 * (see `useLiveFiles`).
 */
export function liveFilesOf(
  controller: CountedSource,
  docs: readonly Doc[],
  tests: TestDocs,
  onQuestion: boolean,
): Map<string, Uint8Array> {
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
}

/**
 * The package the "not right yet" counts are about, read at this moment (`useCountedPackage` for a
 * command, on a page that is not a question).
 */
export function countedPackageNow(
  controller: CountedSource,
  docs: readonly Doc[],
): { pkg: cp.QtiPackage; index: PackageIndex } | null {
  const data = controller.packageData() ?? controller.unsavedData();
  if (!data) return null;
  // Asked from a page that is not a question, so open questions are read too.
  const live = liveFilesOf(controller, docs, useTestStore.getState().docs, false);
  const pkg = withLiveTests(data, live);
  return pkg ? { pkg, index: indexPackage(pkg) } : null;
}
