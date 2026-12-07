import { SHARED_SHEET_ID, sheetChangeKey, useSheetStore } from './state';
import { st } from './texts';

/**
 * What the shell controller needs for the package sheet tab (ADR 0050): its undo and redo. The
 * sheet's history holds the bytes of the files before and after each step; going back writes the
 * old bytes into the open package as a change of the sheet tab.
 */
export function stepSheet(
  direction: 'undo' | 'redo',
  write: (files: ReadonlyMap<string, Uint8Array | null>, docId: string, key: string) => void,
  announce: (text: string) => void,
): boolean {
  const store = useSheetStore.getState();
  const { undo, redo } = store.sheet;
  const from = direction === 'undo' ? undo : redo;
  const step = from[from.length - 1];
  if (!step) {
    announce(st('nothingToUndo'));
    return false;
  }
  write(
    direction === 'undo' ? step.before : step.after,
    SHARED_SHEET_ID,
    sheetChangeKey(direction),
  );
  store.patch(
    direction === 'undo'
      ? { undo: undo.slice(0, -1), redo: [...redo, step], active: step.at, anchor: null }
      : { redo: redo.slice(0, -1), undo: [...undo, step], active: step.at, anchor: null },
  );
  announce(st(direction === 'undo' ? 'undone' : 'redone'));
  return true;
}

export { SHARED_SHEET_ID };
export const resetSheet = (): void => {
  useSheetStore.getState().reset();
};
