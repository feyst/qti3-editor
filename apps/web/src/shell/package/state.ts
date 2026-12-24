import { create } from 'zustand';
import type { GroupId } from './lines';
import type { ArrivalReport } from './report';
import type { SheetPosition } from '../shared/SheetGrid';

/** The id of the packing list tab (one per window, ADR 0051). */
export const PACKAGE_TAB_ID = 'qe-package-list';

/** What *Show…* narrows the list to. */
export type ShowFilter = 'all' | 'attention' | 'unused' | 'shared' | 'nogoal' | 'draft';

/**
 * One undo step of the package: the bytes of the files before (`null`: the file was not there) and
 * after. The packing list and the package sheet share one history (ADR 0062 §2b): both write the
 * same files, and two histories could write over each other's later change.
 */
export interface PackageStep {
  readonly before: ReadonlyMap<string, Uint8Array | null>;
  readonly after: ReadonlyMap<string, Uint8Array | null>;
  /** The line of the packing list the focus was on, to go back there. */
  readonly at: string | null;
  /** Names the change: the same key twice in a row is one step (typing in a field). */
  readonly key: string;
  /** The tab the change was made in. */
  readonly origin: 'list' | 'sheet';
  /** For a change of the sheet: the cell the cursor was on. */
  readonly sheetAt?: SheetPosition;
  /**
   * ADR 0062 §2d: questions that were open in a tab. Their files are not in `before` and `after`:
   * each got the change as a step of its own page, and the package step takes that step back.
   */
  readonly docs?: readonly OpenDocChange[];
}

/** One open question changed by a step of the package (ADR 0062 §2d). */
export interface OpenDocChange {
  readonly docId: string;
  readonly path: string;
  /** The file as the question had it before the step and after it. */
  readonly before: Uint8Array;
  readonly after: Uint8Array;
  /**
   * The page history just after the change was made (or undone, or redone): while it is still the
   * same object, nothing happened on that page since and its last step is this one. Null when the
   * change could not be a step of the page; it is then put back as a new change.
   */
  readonly mark: object | null;
}

/** The three lists of the arrival report that can be folded. */
export type ReportPart = 'adapted' | 'kept' | 'skipped';

export interface PackageListState {
  /** The line with the focus (roving), `null` before the first. */
  row: string | null;
  /** `name`: the line's own button; `tick`: its checkbox (← from the name). */
  col: 'name' | 'tick';
  /** Lines that are open (their label and actions show). */
  open: Readonly<Record<string, boolean>>;
  /** The label of the package is open. */
  packageLabelOpen: boolean;
  /** Groups the author folded or unfolded; a group not here folds by itself above 40 lines. */
  fold: Readonly<Partial<Record<GroupId, boolean>>>;
  /** How many lines of a group show (60 more per press). */
  limit: Readonly<Partial<Record<GroupId, number>>>;
  filter: string;
  show: ShowFilter;
  /** Ticked questions (for *Label for these n…*). */
  ticks: Readonly<Record<string, true>>;
  /** The other end of a range selected with Shift+arrow. */
  anchor: string | null;
  /**
   * The user went to a line. Opening the list puts the focus on its first line, which is no choice:
   * until then Properties shows no file (walkthrough K4).
   */
  picked: boolean;
  /** The line being renamed, with the refusal or warning for the text typed so far. */
  rename: string | null;
  moving: string | null;
  /** The line whose removal waits for an answer. */
  confirm: string | null;
  /** *Label for these n…* is open. */
  bulk: boolean;
  /** Files added in this session ("added just now"). */
  added: Readonly<Record<string, true>>;
  /** The report is shown (it can be put away and brought back). */
  reportOpen: boolean;
  reportParts: Readonly<Record<ReportPart, boolean>>;
  /** The `Attention.key` F8 is at. */
  cursor: string | null;
  /** The language the label of an owner is shown in (`'manifest'` or a path). */
  labelLanguage: Readonly<Record<string, string | null>>;
  undo: readonly PackageStep[];
  redo: readonly PackageStep[];
  /** Counts the writes, so that the page reads the package again. */
  revision: number;
  /** What arrived (set by the controller when a package is opened). */
  arrival: ArrivalReport | null;
}

const initial = (): PackageListState => ({
  row: null,
  col: 'name',
  open: {},
  packageLabelOpen: false,
  fold: {},
  limit: {},
  filter: '',
  show: 'all',
  ticks: {},
  anchor: null,
  picked: false,
  rename: null,
  moving: null,
  confirm: null,
  bulk: false,
  added: {},
  reportOpen: true,
  reportParts: { adapted: true, kept: false, skipped: true },
  cursor: null,
  labelLanguage: {},
  undo: [],
  redo: [],
  revision: 0,
  arrival: null,
});

interface PackageStore {
  list: PackageListState;
  patch: (change: Partial<PackageListState>) => void;
  push: (step: PackageStep) => void;
  /** A new package: everything but the arrival starts again. */
  reset: (arrival?: ArrivalReport | null) => void;
}

/** The packing list's own state: where the focus is, what is open and its history. */
export const usePackageStore = create<PackageStore>((set) => ({
  list: initial(),
  patch: (change) => {
    set((s) => ({ list: { ...s.list, ...change } }));
  },
  push: (step) => {
    set((s) => {
      const last = s.list.undo[s.list.undo.length - 1];
      // A step that changed open questions is its own step: they each have one step for it.
      const merged: PackageStep | undefined =
        last && last.key === step.key && !last.docs && !step.docs
          ? {
              ...last,
              before: new Map([...step.before, ...last.before]),
              after: new Map([...last.after, ...step.after]),
            }
          : undefined;
      return {
        list: {
          ...s.list,
          undo: [...(merged ? s.list.undo.slice(0, -1) : s.list.undo), merged ?? step].slice(-200),
          redo: [],
          revision: s.list.revision + 1,
        },
      };
    });
  },
  reset: (arrival = null) => {
    set({ list: { ...initial(), arrival } });
  },
}));

let changeCount = 0;
/** A key for one change of the packing list (each edit is its own undo step). */
export const packageChangeKey = (what: string): string => {
  changeCount += 1;
  return `package-${what}-${String(changeCount)}`;
};
