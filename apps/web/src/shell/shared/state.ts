import { sharedText } from '@qti3-editor/editor';
import { create } from 'zustand';
import { focusSoon } from '../focus';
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
  /** The dialog that is open over the sheet. */
  dialog: SheetDialog | null;
}

/** The dialogs of the sheet (ADR 0050 step 2: dialogs outside the page). */
export type SheetDialog =
  /** Enter on a material cell: that material for the selected questions. */
  | { kind: 'material'; column: sharedText.MaterialColumn; items: string[] }
  /** *Materials for n questions…*: every material, with the questions side by side. */
  | { kind: 'materials'; items: string[] }
  /** Enter on a shared text: *Use in other questions…*; `items` are ticked to start with. */
  | { kind: 'useIn'; path: string; items: string[] }
  /** Enter on a missing shared text (STIM-01): point to another one, or take it out. */
  | { kind: 'missing'; path: string };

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

/** Closes the dialog of the sheet; the focus goes back to the active cell. */
export function closeSheetDialog(): void {
  useSheetStore.getState().patch({ dialog: null });
  focusSoon(() => document.querySelector<HTMLElement>('[data-sheet-grid] td[tabindex="0"]'));
}

let changeCount = 0;
/** A key for one change of the sheet (each edit is its own undo step). */
export const sheetChangeKey = (what: string): string => {
  changeCount += 1;
  return `sheet-${what}-${String(changeCount)}`;
};
