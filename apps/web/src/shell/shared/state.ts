import { sharedText } from '@qti3-editor/editor';
import { create } from 'zustand';
import type { SheetPosition } from './SheetGrid';

/** The id of the package sheet tab (one per window, ADR 0050). */
export const SHARED_SHEET_ID = 'qe-package-sheet';

/** One undo step: the bytes of the files before (`null`: the file was not there) and after. */
export interface SheetStep {
  readonly before: ReadonlyMap<string, Uint8Array | null>;
  readonly after: ReadonlyMap<string, Uint8Array | null>;
  /** Where the cursor was, to go back there. */
  readonly at: SheetPosition;
}

export interface SheetState {
  active: SheetPosition;
  anchor: number | null;
  undo: SheetStep[];
  redo: SheetStep[];
  /** Enter on a material cell: the dialog for that column and these items. */
  dialog: { column: sharedText.MaterialColumn; items: string[] } | null;
}

interface SheetStore {
  sheet: SheetState;
  patch: (change: Partial<SheetState>) => void;
  push: (step: SheetStep) => void;
  reset: () => void;
}

const initial = (): SheetState => ({
  active: { row: 0, col: 0 },
  anchor: null,
  undo: [],
  redo: [],
  dialog: null,
});

/** The package sheet's own state: the cursor and its history (the files live in the package). */
export const useSheetStore = create<SheetStore>((set) => ({
  sheet: initial(),
  patch: (change) => {
    set((s) => ({ sheet: { ...s.sheet, ...change } }));
  },
  push: (step) => {
    set((s) => ({ sheet: { ...s.sheet, undo: [...s.sheet.undo, step].slice(-200), redo: [] } }));
  },
  reset: () => {
    set({ sheet: initial() });
  },
}));

let changeCount = 0;
/** A key for one change of the sheet (each edit is its own undo step). */
export const sheetChangeKey = (what: string): string => {
  changeCount += 1;
  return `sheet-${what}-${String(changeCount)}`;
};
