import { useSheetStore } from '../shared/state';
import { packageChangeKey, PACKAGE_TAB_ID, usePackageStore } from './state';
import { pk } from './texts';

/** What a step of the package history needs from the controller. */
export interface PackageHistoryHost {
  /** The bytes of a file of the open package now; `null` when it is not there. */
  fileNow(path: string): Uint8Array | null;
  /** The title of the tab that has `path` open, `null` when no tab has. */
  openTabOf(path: string): string | null;
  write(files: ReadonlyMap<string, Uint8Array | null>, docId: string, key: string): void;
  announce(text: string): void;
}

const sameBytes = (a: Uint8Array | null, b: Uint8Array | null): boolean => {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
};

/**
 * Undo or redo of the package (ADR 0051, ADR 0062 §2b and G9): the packing list and the package
 * sheet share one history, so Ctrl+Z in either tab takes back the last change of the package,
 * wherever it was made. A step is not written blindly:
 * - a file the step would change that is open in a tab is left alone, because that tab writes its
 *   own copy over it on Save; the author is told to close it first;
 * - a file that changed after the step (a Save from a tab, another edit) is not overwritten.
 * In both cases the step stays where it is and nothing is written.
 */
export function stepPackage(
  direction: 'undo' | 'redo',
  from: 'list' | 'sheet',
  docId: string,
  host: PackageHistoryHost,
): boolean {
  const store = usePackageStore.getState();
  const { undo, redo } = store.list;
  const stack = direction === 'undo' ? undo : redo;
  const step = stack[stack.length - 1];
  if (!step) {
    host.announce(pk('nothingToUndo'));
    return false;
  }
  const expected = direction === 'undo' ? step.after : step.before;
  const target = direction === 'undo' ? step.before : step.after;
  for (const path of target.keys()) {
    const title = host.openTabOf(path);
    if (title !== null) {
      host.announce(pk('undo.openInTab', { title }));
      return false;
    }
  }
  for (const [path, bytes] of expected)
    if (!sameBytes(host.fileNow(path), bytes)) {
      host.announce(pk('undo.changedSince', { file: path }));
      return false;
    }
  host.write(target, docId, packageChangeKey(direction));
  store.patch(
    direction === 'undo'
      ? {
          undo: undo.slice(0, -1),
          redo: [...redo, step],
          ...(step.origin === 'list' ? { row: step.at } : {}),
          revision: store.list.revision + 1,
        }
      : {
          redo: redo.slice(0, -1),
          undo: [...undo, step],
          ...(step.origin === 'list' ? { row: step.at } : {}),
          revision: store.list.revision + 1,
        },
  );
  if (step.origin === 'sheet' && step.sheetAt)
    useSheetStore.getState().patch({ active: step.sheetAt, anchor: null });
  const done = direction === 'undo' ? 'undone' : 'redone';
  host.announce(pk(step.origin === from ? done : `${done}.${step.origin}`));
  return true;
}

export { PACKAGE_TAB_ID };
/**
 * The tab closed: the cursor starts again, the report stays, and so does the history (it is the
 * package's, shared with the sheet: ADR 0062 §2b). Another package resets it (`reset`).
 */
export const resetPackageList = (): void => {
  const store = usePackageStore.getState();
  const { undo, redo, revision, arrival } = store.list;
  store.reset(arrival);
  store.patch({ undo, redo, revision: revision + 1 });
};
