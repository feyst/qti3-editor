import { create } from 'zustand';

/**
 * Editing a shared text from a question (ADR 0050 step 3): which head is open, and which shared
 * texts the author has already agreed to change for all questions in this session (the warning
 * comes at the first key per text per session, ADR 0050 beslispunt 1).
 */
export interface EditingHead {
  docId: string;
  /** Path of the stimulus in the package. */
  path: string;
  refIdentifier: string;
  /** Change key of this opening. */
  key: string;
}

/** The head that has the focus (not editing): Properties shows the shared text (ADR 0050 3b). */
export interface SelectedHead {
  docId: string;
  refIdentifier: string;
}

interface HeadStore {
  editing: EditingHead | null;
  selected: SelectedHead | null;
  select: (head: SelectedHead | null) => void;
  confirmed: ReadonlySet<string>;
  open: (head: Omit<EditingHead, 'key'>) => void;
  close: () => void;
  confirm: (path: string) => void;
}

export const useHeadStore = create<HeadStore>((set) => ({
  editing: null,
  selected: null,
  select: (head) => {
    set((s) =>
      s.selected?.docId === head?.docId && s.selected?.refIdentifier === head?.refIdentifier
        ? s
        : { selected: head },
    );
  },
  confirmed: new Set(),
  open: (head) => {
    set({ editing: { ...head, key: `head-${String(Date.now())}-${String(Math.random())}` } });
  },
  close: () => {
    set({ editing: null });
  },
  confirm: (path) => {
    set((s) => ({ confirmed: new Set([...s.confirmed, path]) }));
  },
}));
