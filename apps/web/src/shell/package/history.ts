import { packageChangeKey, PACKAGE_TAB_ID, usePackageStore } from './state';
import { pk } from './texts';

/**
 * What the shell controller needs for the packing list tab (ADR 0051): its undo and redo. The
 * history holds the bytes of the files before and after each step; going back writes the old bytes
 * into the open package as a change of the packing list tab (the same shape as the package sheet's).
 */
export function stepPackage(
  direction: 'undo' | 'redo',
  write: (files: ReadonlyMap<string, Uint8Array | null>, docId: string, key: string) => void,
  announce: (text: string) => void,
): boolean {
  const store = usePackageStore.getState();
  const { undo, redo } = store.list;
  const from = direction === 'undo' ? undo : redo;
  const step = from[from.length - 1];
  if (!step) {
    announce(pk('nothingToUndo'));
    return false;
  }
  write(
    direction === 'undo' ? step.before : step.after,
    PACKAGE_TAB_ID,
    packageChangeKey(direction),
  );
  store.patch(
    direction === 'undo'
      ? {
          undo: undo.slice(0, -1),
          redo: [...redo, step],
          row: step.at,
          revision: store.list.revision + 1,
        }
      : {
          redo: redo.slice(0, -1),
          undo: [...undo, step],
          row: step.at,
          revision: store.list.revision + 1,
        },
  );
  announce(pk(direction === 'undo' ? 'undone' : 'redone'));
  return true;
}

export { PACKAGE_TAB_ID };
/** The tab closed or another package opened: the cursor and the history start again, the report stays. */
export const resetPackageList = (): void => {
  const store = usePackageStore.getState();
  store.reset(store.list.arrival);
};
